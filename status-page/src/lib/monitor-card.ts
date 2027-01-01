export function formatUptime(uptimePercent: number | undefined): string {
  if (uptimePercent == null) return '—';
  return `${formatUptimeNumber(uptimePercent)}%`;
}

export function formatUptimeNumber(uptimePercent: number): string {
  const rounded = uptimePercent.toFixed(2);
  if (rounded === '100.00' && uptimePercent < 100) {
    return '99.99';
  }
  return rounded;
}
