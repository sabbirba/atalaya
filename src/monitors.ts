export const TITLE = 'PreConnect Status';

export const MONITORS = [
  { name: 'PreConnect', url: 'https://preconnect.app/admin' },
  { name: 'PreConnect API', url: 'https://api.preconnect.app/health' },
  { name: 'Mail', url: 'https://mailcow.preconnect.app/' },
  { name: 'Webmail', url: 'https://webmail.preconnect.app/' },
] as const;

export type Monitor = (typeof MONITORS)[number];
