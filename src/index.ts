import type { Env } from './types.js';

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) {
      return asset;
    }

    const cached = request.method === 'GET' ? await caches.default.match(request) : undefined;
    if (cached) {
      return cached;
    }

    const page: { default: ExportedHandler<Env> } = await import(
      // @ts-expect-error
      '../status-page/dist/server/index.mjs'
    );
    const response = await page.default.fetch!(
      request as unknown as Request<unknown, IncomingRequestCfProperties>,
      env,
      ctx
    );
    if (request.method !== 'GET' || response.status !== 200) {
      return response;
    }

    const fresh = new Response(response.body, response);
    fresh.headers.set('Cache-Control', 'public, max-age=5');
    ctx.waitUntil(caches.default.put(request, fresh.clone()));
    return fresh;
  },

  async scheduled(_event: ScheduledController, env: Env): Promise<void> {
    await env.WATCH.getByName('main', { locationHint: 'apac' }).start();
  },
} satisfies ExportedHandler<Env>;

export default worker;

export { Watch } from './watch.js';
