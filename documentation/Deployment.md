# Deployment

Leaves runs as one Cloudflare Worker named `leaves` at https://leaves.sam-vanwilligen.workers.dev.

- **Frontend**: the Vite build (`frontend/dist`) is served by Workers Static Assets as a single-page app.
- **Backend**: the Express app runs as a Cloudflare Container built from `backend/Dockerfile`. The Worker (`worker/index.ts`) forwards `/auth`, `/user`, `/session`, `/template`, `/storynode`, and `/health` to it. One container instance runs and sleeps after 30 idle minutes, so the first request after a sleep takes a few seconds.
- **Database**: MongoDB Atlas, project `Leaves`, free M0 cluster `leaves` (AWS us-east-1), database `leaves`. The access list allows `0.0.0.0/0` because container IPs are not fixed.
- **Config**: `wrangler.jsonc` at the repo root. Non-secret values are in `vars`. Secrets are Worker secrets: `MONGO_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `EMAIL_SENDER`, `RESEND_API_KEY`. The Worker passes them to the container as environment variables when it starts.

Frontend and API share one origin, so the production frontend uses `VITE_BASEAPIURL=/` (`frontend/.env.production`) and auth cookies are host-only.

## Automatic deploys and CI

- **Workers Builds** is connected to `sandervw/LeavesApp`. Each push to `main` runs `npm ci --prefix frontend && npm run build --prefix frontend`, then `npx wrangler deploy`, which also builds the container image.
- **GitHub Actions** (`.github/workflows/ci.yml`) runs the backend and frontend tests on pushes to `main` and on pull requests.

## Email

Resend sends verification and password-reset email with the `leavesapp` sending key. Until a leavesapp domain is verified, `EMAIL_SENDER` is Resend's test sender `onboarding@resend.dev`, which only delivers to the Resend account owner's address.

## Commands

Run these from the repo root for a manual deploy. Docker must be running, because `wrangler deploy` builds the container image.

```bash
npm run deploy                          # build frontend, build and push the image, deploy the Worker
npx wrangler secret put <NAME>          # set or change a secret
npx wrangler tail leaves                # stream Worker logs
curl https://leaves.sam-vanwilligen.workers.dev/health   # backend and database health
```

A changed secret reaches the container the next time it starts.
