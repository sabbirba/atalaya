import { QUIET_SECONDS, REMIND_SECONDS } from './constants.js';
import { html, plain } from './mail-html.js';
import { TITLE } from './monitors.js';
import type { Env } from './types.js';

export type Alerted = { down: boolean; mailed: number; since: number };

export type Watched = {
  name: string;
  url: string;
  status: 'up' | 'down';
  changed: number;
  error: string;
  alerted?: Alerted;
};

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

const at = (seconds: number): string => clock.format(new Date(seconds * 1000));

function lasted(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ${seconds % 60} s`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

type Kind = 'Down' | 'Back up' | 'Still down';

function kind(item: Watched, now: number): Kind | undefined {
  const alerted = item.alerted;
  const wasDown = alerted?.down ?? false;
  const quiet = alerted !== undefined && now - alerted.mailed < QUIET_SECONDS;
  if (item.status === 'down') {
    if (!wasDown) return quiet ? undefined : 'Down';
    return now - alerted!.mailed >= REMIND_SECONDS ? 'Still down' : undefined;
  }

  return wasDown ? 'Back up' : undefined;
}

function block(item: Watched, what: Kind, now: number): string {
  if (what === 'Back up') {
    const since = item.alerted!.since;
    return `**${item.name}** is back up.\n  Back up: ${at(item.changed)}\n  Was down: ${at(since)}\n  Lasted: ${lasted(item.changed - since)}\n  Address: ${item.url}`;
  }

  if (what === 'Down') {
    return `**${item.name}** is down.\n  Since: ${at(item.changed)}\n  Reason: ${item.error}\n  Address: ${item.url}`;
  }

  const since = item.alerted!.since;
  return `**${item.name}** is still down.\n  Since: ${at(since)}\n  Lasted: ${lasted(now - since)}\n  Reason: ${item.error}\n  Address: ${item.url}`;
}

export async function announce(env: Env, items: Watched[], now: number): Promise<boolean> {
  let sent = false;
  for (const what of ['Down', 'Still down', 'Back up'] as const) {
    const group = items.filter(item => kind(item, now) === what);
    if (group.length === 0) continue;
    const body = `${group.map(item => block(item, what, now)).join('\n\n')}\n\nTimes are in Dhaka.\n\nRegards,\n${TITLE}\nstatus.preconnect.app`;
    try {
      await env.EMAIL.send({
        to: env.ALERT_TO,
        from: { name: TITLE, email: env.ALERT_FROM },
        subject: `${what}: ${group.map(item => item.name).join(', ')}`,
        text: plain(body),
        html: html(body),
      });
    } catch (error) {
      console.error(JSON.stringify({ event: 'alert_failed', error: String(error) }));
      continue;
    }

    for (const item of group) {
      item.alerted = {
        down: what !== 'Back up',
        mailed: now,
        since: what === 'Down' ? item.changed : item.alerted!.since,
      };
    }

    sent = true;
  }

  return sent;
}
