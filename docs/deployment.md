# Deployment

One Worker, `lucencies`, built by Cloudflare Workers Builds. No GitHub Actions job holds Cloudflare credentials.

| Push to | Builds runs | Result |
|---|---|---|
| `main` | `npm run build`, then `npx wrangler deploy` | Production on `https://lucencies.sam-vanwilligen.workers.dev` |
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

- **Production** (top level): the `lucencies` D1 as `DATABASE`, and the workers.dev address.
- **Previews** (`previews` block): the `lucencies-preview` D1 as `DATABASE`, shared by every Preview. A new binding goes in both places.
- **Static assets:** the Vite build, served as a single-page app. Paths under `/api/` run the Worker first.
- **Observability** is on for both.

`GET /api/health` reads D1 and answers `{"status":"ok"}`:

```bash
curl https://lucencies.sam-vanwilligen.workers.dev/api/health
```

## No indexing on workers.dev

`public/_headers` adds `X-Robots-Tag: noindex` on every workers.dev host.

## D1 migrations

Schema changes ship as Drizzle migrations in `migrations/`. `npm run db:generate` writes one from `src/db/schema.ts`, and `npm run db:migrate:local` applies them to the local database in `.wrangler/state`.

Apply remote migrations before the code that needs them deploys. Production needs the CEO's yes every time:

```bash
npx wrangler d1 migrations apply lucencies --remote
```

## Secrets

Production secrets are set with `npx wrangler secret put NAME`, and Preview secrets with `npx wrangler preview base-config secret put NAME`. The Worker needs none yet.

## The first version

The `leaves` Worker and its MongoDB Atlas project run the first version. Nothing deploys to them.
