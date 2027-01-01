# Atalaya

Uptime checks and a status page on Cloudflare Workers. A fork of [dcarrillo/atalaya](https://github.com/dcarrillo/atalaya), cut down to HTTP checks every 10 seconds.

## How it works

- `src/watch.ts`: a Durable Object wakes itself every 10 seconds with an alarm and checks every address in `src/monitors.ts` at once. An address is down after 3 failed checks in a row.
- It keeps counters in memory and writes one row per address per minute to D1, plus one row per hour for the 90-day history.
- The page reads the current status, last check, last answer time and last failure reason live from the Durable Object, and is cached at the edge for 5 seconds.
- Services show in the order of the list, with any that are down first.
- `src/alert.ts`: one mail when a service has failed 3 checks in a row (30 seconds), one when it is back, and a reminder every hour while it stays down. Several services share one mail, and a flapping service gets at most one Down mail in 10 minutes. Mail is sent by Cloudflare (`EMAIL` binding) from `ALERT_FROM` to the secret `ALERT_TO`, in the layout of `src/mail-html.ts`.
- A timer runs once a minute only to restart the alarm if it ever stops.
- `status-page/`: the Astro page served by the same Worker. Times are in Dhaka.

## Change the checks

Edit `src/monitors.ts`, then deploy.

## Deploy

```bash
bun install
```

```bash
bun run deploy
```

The build needs Node.js, which comes with the packages (`node-bin-darwin-arm64`), so nothing is installed system-wide.

## Removed from the original

Webhook alerts, TCP, DNS and certificate checks, regional checks, maintenance windows, incidents, banner, password, YAML config, web fonts, tests and linters.
