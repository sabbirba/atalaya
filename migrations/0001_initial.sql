CREATE TABLE check_results (
  monitor_name TEXT NOT NULL,
  checked_at INTEGER NOT NULL,
  status TEXT NOT NULL,
  response_time_ms INTEGER NOT NULL,
  PRIMARY KEY (checked_at, monitor_name)
) WITHOUT ROWID;

CREATE TABLE check_results_hourly (
  monitor_name TEXT NOT NULL,
  hour_timestamp INTEGER NOT NULL,
  total_checks INTEGER NOT NULL,
  successful_checks INTEGER NOT NULL,
  avg_response_time_ms INTEGER NOT NULL,
  PRIMARY KEY (hour_timestamp, monitor_name)
) WITHOUT ROWID;

CREATE TABLE monitor_state (
  monitor_name TEXT PRIMARY KEY,
  current_status TEXT NOT NULL,
  last_status_change INTEGER NOT NULL
) WITHOUT ROWID;
