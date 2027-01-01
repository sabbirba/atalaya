import { DurableObject } from 'cloudflare:workers';
import { check } from './check.js';
import { EVERY_MS, FAILURES_TO_CONFIRM, STALLED_MS } from './constants.js';
import { deleteOld, emptyBucket, hourRow, minuteRow, stateRow } from './db.js';
import type { Bucket } from './db.js';
import { MONITORS } from './monitors.js';
import type { Env } from './types.js';

type Entry = {
  status: 'up' | 'down';
  failures: number;
  changed: number;
  minute: Bucket;
  hour: Bucket;
};

type State = { minute: number; hour: number; entries: Record<string, Entry> };

export class Watch extends DurableObject<Env> {
  private state?: State;

  async start(): Promise<void> {
    const next = await this.ctx.storage.getAlarm();
    if (next === null || next < Date.now() - STALLED_MS) {
      await this.ctx.storage.setAlarm(Date.now());
    }
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    await this.ctx.storage.setAlarm(now - (now % EVERY_MS) + EVERY_MS);
    try {
      await this.run(Math.floor(now / 1000));
    } catch (error) {
      console.error(JSON.stringify({ event: 'watch_error', error: String(error) }));
    }
  }

  private async run(now: number): Promise<void> {
    const results = await Promise.all(MONITORS.map(check));
    const minute = Math.floor(now / 60);
    const hour = Math.floor(now / 3600);
    this.state ??= (await this.ctx.storage.get<State>('state')) ?? { minute, hour, entries: {} };
    const state = this.state;
    const database = this.env.DB;
    const writes: D1PreparedStatement[] = [];
    let save = false;

    if (minute !== state.minute) {
      for (const [name, entry] of Object.entries(state.entries)) {
        if (entry.minute.total > 0) {
          writes.push(minuteRow(database, name, state.minute * 60, entry.minute));
        }

        entry.minute = emptyBucket();
      }

      state.minute = minute;
      save = true;
    }

    if (hour !== state.hour) {
      for (const [name, entry] of Object.entries(state.entries)) {
        if (entry.hour.total > 0) {
          writes.push(hourRow(database, name, state.hour * 3600, entry.hour));
        }

        entry.hour = emptyBucket();
      }

      writes.push(...deleteOld(database, now));
      state.hour = hour;
    }

    const entries: Record<string, Entry> = {};
    for (const result of results) {
      let entry = state.entries[result.name];
      if (!entry) {
        entry = { status: 'up', failures: 0, changed: now, minute: emptyBucket(), hour: emptyBucket() };
        writes.push(stateRow(database, result.name, entry.status, now));
        save = true;
      }

      const before = entry.status;
      if (result.up) {
        entry.failures = 0;
        entry.status = 'up';
      } else {
        entry.failures++;
        if (entry.failures >= FAILURES_TO_CONFIRM) {
          entry.status = 'down';
        }
      }

      if (entry.status !== before) {
        entry.changed = now;
        writes.push(stateRow(database, result.name, entry.status, now));
        save = true;
      }

      for (const bucket of [entry.minute, entry.hour]) {
        bucket.total++;
        bucket.down ||= entry.status === 'down';
        if (result.up) {
          bucket.ok++;
          bucket.sum += result.ms;
        }
      }

      entries[result.name] = entry;
    }

    state.entries = entries;
    if (writes.length > 0) {
      await database.batch(writes);
    }

    if (save) {
      await this.ctx.storage.put('state', state);
    }
  }
}
