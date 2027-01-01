import { UPTIME_WINDOW_DAYS } from './constants.js';
import { MONITORS, TITLE } from './monitors.js';
import type { ApiDayStatus, ApiRecentCheck, Env, StatusApiResponse } from './types.js';

type HourlyRow = {
  monitor_name: string;
  hour_timestamp: number;
  total_checks: number;
  successful_checks: number;
};

type CheckRow = {
  monitor_name: string;
  checked_at: number;
  status: string;
  response_time_ms: number;
};

const DAY = 86_400;
const DHAKA_OFFSET = 6 * 3600;

function group<T extends { monitor_name: string }>(rows: T[]): Map<string, T[]> {
  const byMonitor = new Map<string, T[]>();
  for (const row of rows) {
    const list = byMonitor.get(row.monitor_name);
    if (list) {
      list.push(row);
    } else {
      byMonitor.set(row.monitor_name, [row]);
    }
  }

  return byMonitor;
}

function percent(rows: HourlyRow[], total = 0, ok = 0): number | undefined {
  for (const row of rows) {
    total += row.total_checks;
    ok += row.successful_checks;
  }

  return total > 0 ? (ok / total) * 100 : undefined;
}

function dailyHistory(
  hourly: HourlyRow[],
  now: number,
  total: number,
  ok: number
): ApiDayStatus[] {
  const today = Math.floor((now + DHAKA_OFFSET) / DAY) * DAY - DHAKA_OFFSET;
  return Array.from({ length: UPTIME_WINDOW_DAYS }, (_, index) => {
    const start = today - (UPTIME_WINDOW_DAYS - 1 - index) * DAY;
    return {
      date: new Date((start + DHAKA_OFFSET) * 1000).toISOString().slice(0, 10),
      uptimePercent: percent(
        hourly.filter(row => row.hour_timestamp >= start && row.hour_timestamp < start + DAY),
        start === today ? total : 0,
        start === today ? ok : 0
      ),
    };
  });
}

export async function getStatusApiData(env: Env): Promise<StatusApiResponse> {
  const database = env.DB;
  const now = Math.floor(Date.now() / 1000);
  const [live, [hourly, checks]] = await Promise.all([
    env.WATCH.getByName('main', { locationHint: 'apac' }).snapshot(),
    database.batch([
      database
        .prepare(
          'SELECT monitor_name, hour_timestamp, total_checks, successful_checks FROM check_results_hourly WHERE hour_timestamp >= ?'
        )
        .bind(now - UPTIME_WINDOW_DAYS * DAY),
      database
        .prepare(
          'SELECT monitor_name, checked_at, status, response_time_ms FROM check_results WHERE checked_at >= ? ORDER BY checked_at'
        )
        .bind(now - DAY),
    ]),
  ]);

  const hourlyByMonitor = group(hourly.results as HourlyRow[]);
  const checksByMonitor = group(checks.results as CheckRow[]);

  return {
    title: TITLE,
    lastUpdated: live.checked || now,
    monitors: MONITORS.map(({ name }) => {
      const current = live.monitors[name];
      const hours = hourlyByMonitor.get(name) ?? [];
      const total = current?.total ?? 0;
      const ok = current?.ok ?? 0;
      return {
        name,
        status: current?.status ?? 'unknown',
        lastChecked: current ? live.checked : undefined,
        lastResponseMs: current?.status === 'up' ? current.ms : undefined,
        changed: current?.changed,
        lastFailure: current?.failed,
        uptimePercent: percent(hours, total, ok),
        dailyHistory: dailyHistory(hours, now, total, ok),
        recentChecks: (checksByMonitor.get(name) ?? []).map(
          (row): ApiRecentCheck => ({
            timestamp: row.checked_at,
            status: row.status === 'up' ? 'up' : 'down',
            responseTimeMs: row.response_time_ms,
          })
        ),
      };
    }),
  };
}
