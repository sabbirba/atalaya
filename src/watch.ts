import { DurableObject } from 'cloudflare:workers';
import { announce } from './alert.js';
import type { Alerted, Watched } from './alert.js';
import { check } from './check.js';
import { EVERY_MS, FAILURES_TO_CONFIRM, STALLED_MS } from './constants.js';
import { deleteOld, emptyBucket, hourRow, minuteRow } from './db.js';
import type { Bucket } from './db.js';
import { MONITORS } from './monitors.js';
import type { Env } from './types.js';

type Entry = {
  status: 'up' | 'down';
  failures: number;
  changed: number;
  ms: number;
  failed?: { at: number; error: string };
  alerted?: Alerted;
  minute: Bucket;
  hour: Bucket;
};

type State = { minute: number; hour: number; checked: number; entries: Record<string, Entry> };

export type Snapshot = {
  checked: number;
  monitors: Record<
    string,
    {
      status: 'up' | 'down';
      changed: number;
      ms: number;
      failed?: { at: number; error: string };
      total: number;
      ok: number;
    }
  >;
};

export class Watch extends DurableObject<Env> {
  private state?: State;

  async start(): Promise<void> {
    const next = await this.ctx.storage.getAlarm();
    if (next === null || next < Date.now() - STALLED_MS) {
      await this.ctx.storage.setAlarm(Date.now());
    }
  }

  async snapshot(): Promise<Snapshot> {
    const state = await this.load();
    const monitors: Snapshot['monitors'] = {};
    for (const [name, entry] of Object.entries(state.entries)) {
      monitors[name] = {
        status: entry.status,
        changed: entry.changed,
        ms: entry.ms ?? 0,
        failed: entry.failed,
        total: entry.hour.total,
        ok: entry.hour.ok,
      };
    }

    return { checked: state.checked ?? 0, monitors };
  }

  private async load(): Promise<State> {
    const now = Math.floor(Date.now() / 1000);
    this.state ??= (await this.ctx.storage.get<State>('state')) ?? {
      minute: Math.floor(now / 60),
      hour: Math.floor(now / 3600),
      checked: 0,
      entries: {},
    };
    return this.state;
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
    const state = await this.load();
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
        entry = {
          status: 'up',
          failures: 0,
          changed: now,
          ms: 0,
          minute: emptyBucket(),
          hour: emptyBucket(),
        };
        save = true;
      }

      const before = entry.status;
      entry.ms = result.ms;
      if (result.up) {
        entry.failures = 0;
        entry.status = 'up';
      } else {
        entry.failures++;
        entry.failed = { at: now, error: result.error };
        save = true;
        if (entry.failures >= FAILURES_TO_CONFIRM) {
          entry.status = 'down';
        }
      }

      if (entry.status !== before) {
        entry.changed = now;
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
    state.checked = now;

    const watched: Watched[] = MONITORS.map(({ name, url }) => ({
      name,
      url,
      status: entries[name].status,
      changed: entries[name].changed,
      error: entries[name].failed?.error ?? '',
      alerted: entries[name].alerted,
    }));
    if (await announce(this.env, watched, now)) {
      for (const item of watched) {
        entries[item.name].alerted = item.alerted;
      }

      save = true;
    }
    if (writes.length > 0) {
      await database.batch(writes);
    }

    if (save) {
      await this.ctx.storage.put('state', state);
    }
  }
}
