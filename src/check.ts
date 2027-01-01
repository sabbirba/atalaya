import { TIMEOUT_MS } from './constants.js';
import type { Monitor } from './monitors.js';

export type CheckResult = { name: string; up: boolean; ms: number; error: string };

export async function check(monitor: Monitor): Promise<CheckResult> {
  const started = Date.now();
  let error = '';
  try {
    const response = await fetch(monitor.url, {
      cache: 'no-store',
      redirect: 'manual',
      headers: { 'User-Agent': 'atalaya-uptime' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await response.body?.cancel();
    error = response.status === 200 ? '' : `HTTP ${response.status}`;
  } catch (caught) {
    error =
      caught instanceof Error && caught.name === 'TimeoutError'
        ? `no answer in ${TIMEOUT_MS / 1000} s`
        : 'could not connect';
  }

  return { name: monitor.name, up: error === '', ms: Date.now() - started, error };
}
