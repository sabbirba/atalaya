import type { Watch } from './watch.js';

export type Env = {
  DB: D1Database;
  WATCH: DurableObjectNamespace<Watch>;
  ASSETS: Fetcher;
};

export type StatusApiResponse = {
  monitors: ApiMonitorStatus[];
  lastUpdated: number;
  title: string;
};

export type ApiMonitorStatus = {
  name: string;
  status: 'up' | 'down' | 'unknown';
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
