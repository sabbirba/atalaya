import { TIMEOUT_MS } from './constants.js';
import type { Monitor } from './monitors.js';

export type CheckResult = { name: string; up: boolean; ms: number };

export async function check(monitor: Monitor): Promise<CheckResult> {
  const started = Date.now();
  let up = false;
  try {
    const response = await fetch(monitor.url, {
      cache: 'no-store',
      redirect: 'manual',
      headers: { 'User-Agent': 'atalaya-uptime' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await response.body?.cancel();
    up = response.status === 200;
  } catch {
    up = false;
  }

  return { name: monitor.name, up, ms: Date.now() - started };
}
