import { RAW_RETENTION_HOURS, UPTIME_WINDOW_DAYS } from './constants.js';

export type Bucket = { total: number; ok: number; sum: number; down: boolean };

export const emptyBucket = (): Bucket => ({ total: 0, ok: 0, sum: 0, down: false });

const average = (bucket: Bucket): number => (bucket.ok > 0 ? Math.round(bucket.sum / bucket.ok) : 0);

export function minuteRow(
  database: D1Database,
  name: string,
  minuteStart: number,
  bucket: Bucket
): D1PreparedStatement {
  return database
    .prepare(
      'INSERT OR REPLACE INTO check_results (monitor_name, checked_at, status, response_time_ms) VALUES (?, ?, ?, ?)'
    )
    .bind(name, minuteStart, bucket.down ? 'down' : 'up', average(bucket));
}

export function hourRow(
  database: D1Database,
  name: string,
  hourStart: number,
  bucket: Bucket
): D1PreparedStatement {
  return database
    .prepare(
      'INSERT OR REPLACE INTO check_results_hourly (monitor_name, hour_timestamp, total_checks, successful_checks, avg_response_time_ms) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(name, hourStart, bucket.total, bucket.ok, average(bucket));
}

export function stateRow(
  database: D1Database,
  name: string,
  status: string,
  changed: number
): D1PreparedStatement {
  return database
    .prepare(
      'INSERT OR REPLACE INTO monitor_state (monitor_name, current_status, last_status_change) VALUES (?, ?, ?)'
    )
    .bind(name, status, changed);
}

export function deleteOld(database: D1Database, now: number): D1PreparedStatement[] {
  return [
    database
      .prepare('DELETE FROM check_results WHERE checked_at < ?')
      .bind(now - RAW_RETENTION_HOURS * 3600),
    database
      .prepare('DELETE FROM check_results_hourly WHERE hour_timestamp < ?')
      .bind(now - UPTIME_WINDOW_DAYS * 86_400),
  ];
}
