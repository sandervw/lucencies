import { DurableObject } from 'cloudflare:workers';

interface Env {
  BACKEND: DurableObjectNamespace<Backend>;
  ASSETS: Fetcher;
  APP_ORIGIN: string;
  MAX_TREE_DEPTH: string;
  MONGO_URI: string;
  JWT_SECRET: string;
  JWT_REFRESH_SECRET: string;
  EMAIL_SENDER: string;
  RESEND_API_KEY: string;
}

const PORT = 8080;
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // Container sleeps after 30 idle minutes

/*
* Runs the Express backend container. A single instance keeps the in-memory rate limiter consistent.
*/
export class Backend extends DurableObject<Env> {
  private starting: Promise<void> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const container = ctx.container!;
    if (container.running) {
      void ctx.blockConcurrencyWhile(() => container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS));
    }
  }

  async fetch(request: Request): Promise<Response> {
    // Concurrent requests share one startup and readiness check
    this.starting ??= this.startAndWaitForPort().finally(() => {
      this.starting = undefined;
    });
    await this.starting;

    const url = new URL(request.url);
    url.protocol = 'http:';
    url.host = 'container';
    const forwarded = new Request(url, request);
    forwarded.headers.delete('host');
    return this.ctx.container!.getTcpPort(PORT).fetch(forwarded);
  }

  private async startAndWaitForPort(): Promise<void> {
    const container = this.ctx.container!;
    if (!container.running) {
      const { env } = this;
      container.start({
        image: container.images.base,
        instance: 'lite',
        enableInternet: true, // Needs MongoDB Atlas and the email API
        env: {
          NODE_ENV: 'production',
          PORT: String(PORT),
          APP_ORIGIN: env.APP_ORIGIN,
          MAX_TREE_DEPTH: env.MAX_TREE_DEPTH,
          MONGO_URI: env.MONGO_URI,
          JWT_SECRET: env.JWT_SECRET,
          JWT_REFRESH_SECRET: env.JWT_REFRESH_SECRET,
          EMAIL_SENDER: env.EMAIL_SENDER,
          RESEND_API_KEY: env.RESEND_API_KEY,
        },
      });
    }
    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);

    // Express's '/' route answers 200 once MongoDB is connected
    const port = container.getTcpPort(PORT);
    let lastError: unknown;
    for (let attempt = 0; attempt < 150; attempt++) {
      try {
        const response = await port.fetch('http://container/', { signal: AbortSignal.timeout(1000) });
        await response.body?.cancel();
        if (!response.ok) throw new Error(`Health check returned ${response.status}`);
        return;
      } catch (error) {
        lastError = error;
        await scheduler.wait(200);
      }
    }
    // Stop the unhealthy container so the next request starts a fresh one
    await container.destroy().catch(() => {});
    throw new Error(`Container did not become ready on port ${PORT}`, { cause: lastError });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const backend = env.BACKEND.getByName('main');
    // Pass the real client IP so Express's rate limiter (trust proxy = 1) sees it
    const forwarded = new Request(request);
    forwarded.headers.set('x-forwarded-for', request.headers.get('cf-connecting-ip') ?? '');
    if (url.pathname === '/health') {
      const healthUrl = new URL('/', request.url);
      return backend.fetch(new Request(healthUrl, forwarded));
    }
    return backend.fetch(forwarded);
  },
} satisfies ExportedHandler<Env>;
