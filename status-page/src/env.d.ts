/// <reference path="../.astro/types.d.ts" />
/// <reference types="astro/client" />

declare namespace Cloudflare {
  type Env = {
    DB: D1Database;
    WATCH: import('../../src/types.js').Env['WATCH'];
  };
}

interface Window {
  __atalayaTheme?: {
    get: () => 'light' | 'dark';
    set: (theme: 'light' | 'dark') => void;
    clear: () => void;
  };
}
