# Deployment

One Worker, `lucencies`, built by Cloudflare Workers Builds. No GitHub Actions job holds Cloudflare credentials.

| Push to | Builds runs | Result |
|---|---|---|
| `main` | `npm run build`, then `npx wrangler deploy` | Production on `https://lucencies.com` |
| any other branch | `npm run build`, then `npx wrangler preview` | A Preview at `<branch>-lucencies.sam-vanwilligen.workers.dev`, posted on the PR |

Every merge to `main` is a production deploy.

## Workers Builds settings

In the dashboard (Workers & Pages > `lucencies` > Settings > Build):

- **Git repository:** `sandervw/lucencies`.
- **Production branch:** `main`.
- **Build command:** `npm run build`.
- **Deploy command:** `npx wrangler deploy`.
- **Preview command:** `npx wrangler preview`.
- **Enable Preview Builds:** on.
- **Root directory:** empty (the repository root).
- **Build variables and secrets:** none.

`wrangler deploy` and `wrangler preview` both read the config that `npm run build` generates.

## What `wrangler.jsonc` sets

- **Production** (top level): the `lucencies` D1 as `DATABASE`, `APP_ENVIRONMENT=production`, the rate limiters, and `lucencies.com` as a Custom Domain with the workers.dev address off.
- **Previews** (`previews` block): the `lucencies-preview` D1 as `DATABASE`, shared by every Preview, `APP_ENVIRONMENT=preview`, and their own rate limiters. A new binding goes in both places.
- **Rate limiters:** `AUTH_RATE_LIMITER` allows 10 guarded auth posts a minute per address and path; `WRITER_RATE_LIMITER` allows 300 signed-in requests a minute per Writer; `READ_RATE_LIMITER` allows 120 requests a minute per address to a Share link's page and routes.
- **Required secrets:** a deploy fails without the secrets listed under `secrets.required`.
- **Production host:** in production the Worker answers 404 on any origin but `https://lucencies.com` (`src/api/hosts.ts`). `www.lucencies.com` redirects to it.
- **Static assets:** the Vite build. The Worker runs first on every path but `/assets/*`; see [Pages and search engines](#pages-and-search-engines).
- **Observability** is on for both.

`GET /api/health` reads D1 and answers `{"status":"ok"}`:

```bash
curl https://lucencies.com/api/health
```

## Pages and search engines

- **Pages:** `src/core/site/` lists every page, and `src/api/pages.ts` describes each. The Worker serves each with its own title and description, plus a canonical link for a listed page or `noindex` for the rest. A public file is served as is; any other path gets the Not Found page with a 404. A new screen goes in both.
- **Home:** `npm run build` runs `scripts/prerender.mjs`, which builds the home page's HTML into `dist/client/index.html`. Other pages get an empty root.
- **Sitemap:** the Worker builds `/sitemap.xml` from the listed pages. `public/robots.txt` allows every crawler, blocks `/api/`, and names the sitemap.
- **Zone:** Crawler Hints is on. A Single Redirect rule sends `http` and `https` `www.lucencies.com` to `https://lucencies.com` in one 301, keeping path and query. Every zone in the account has the same rule.

## No indexing on workers.dev

`public/_headers` adds `X-Robots-Tag: noindex` on every workers.dev host.

## D1 migrations

Schema changes ship as Drizzle migrations in `migrations/`. `npm run db:generate` writes one from `src/db/schema.ts`, and `npm run db:migrate:local` applies them to the local database in `.wrangler/state`.

Apply remote migrations before the code that needs them deploys. The shared Preview database comes first:

```bash
npx wrangler d1 migrations apply lucencies-preview --remote --config wrangler.preview-migrations.jsonc
```

Keep `wrangler.preview-migrations.jsonc` in step with `previews.d1_databases`. Production needs the CEO's yes every time:

```bash
npx wrangler d1 migrations apply lucencies --remote
```

## Secrets

Production secrets are set with `npx wrangler secret put NAME`, and Preview secrets with `npx wrangler preview base-config secret put NAME`. Base config changes reach only new Previews.

| Secret | What it is |
|---|---|
| `BETTER_AUTH_SECRET` | A long random string that signs sessions; different in production and Previews |
| `TURNSTILE_SECRET_KEY` | The secret of the `Lucencies` Turnstile widget, whose site key is in `src/web/frame/Turnstile.tsx` |
| `RESEND_API_KEY` | A Resend key that may send from `mail.lucencies.com` |
| `STRIPE_SECRET_KEY` | Production holds `lucencies-worker`, a restricted live key of the `Lucencies` Stripe account; Previews hold its sandbox key |
| `STRIPE_WEBHOOK_SECRET` | The signing secret of the Stripe webhook endpoint at `/api/webhooks/stripe`, which sends `checkout.session.completed` and `customer.subscription.*` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional; Google sign-in stays off without both, and on every Preview |

Local hosts need no secrets for auth: sessions use a local-only secret, the bot check uses Cloudflare's test keys, and mail is captured at `/api/local-mail`. Billing locally reads `STRIPE_SECRET_KEY` from `.dev.vars`; Stripe's webhooks do not reach a local host.

## Stripe

The `Lucencies` account sits in the OddsCo organization. Live mode and the sandbox each hold the product `Lucencies Paid`, two Prices with lookup keys `paid_monthly` and `paid_yearly`, and a saved billing portal that cancels at the period's end. Live mode has one webhook endpoint, for production. The sandbox has one for the Preview under test; a Preview on another branch needs its own endpoint and `STRIPE_WEBHOOK_SECRET`.

## Mail to `privacy@lucencies.com`

Cloudflare Email Routing forwards `privacy@lucencies.com` to the Resend inbox `privacy@mail.lucencies.com`.
