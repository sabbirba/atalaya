import type { Watch } from './watch.js';

export type Env = {
  DB: D1Database;
  WATCH: DurableObjectNamespace<Watch>;
  ASSETS: Fetcher;
  EMAIL: { send(message: Mail): Promise<unknown> };
  ALERT_TO: string;
  ALERT_FROM: string;
};

export type Mail = {
  to: string;
  from: { name: string; email: string };
  subject: string;
  text: string;
  html: string;
};

export type StatusApiResponse = {
  monitors: ApiMonitorStatus[];
  lastUpdated: number;
  title: string;
};

export type ApiMonitorStatus = {
  name: string;
  status: 'up' | 'down' | 'unknown';
  lastChecked: number | undefined;
  lastResponseMs: number | undefined;
  changed: number | undefined;
  lastFailure: { at: number; error: string } | undefined;
  uptimePercent: number | undefined;
  dailyHistory: ApiDayStatus[];
  recentChecks: ApiRecentCheck[];
};

export type ApiDayStatus = {
  date: string;
  uptimePercent: number | undefined;
};

export type ApiRecentCheck = {
  timestamp: number;
  status: 'up' | 'down';
  responseTimeMs: number;
};
