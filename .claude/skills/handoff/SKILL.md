---
name: handoff
description: Current project state, next work, parked questions, and gotchas. Use at the start of every session, and update it when the state or next work changes.
---

# Handoff

Current state and next work. Rewrite this file (`.claude/skills/handoff/SKILL.md`) when stale; never log history.

## State

- The scaffold is in place: one Worker, `lucencies`, serves a placeholder page and `GET /api/health`. No feature, account, or table exists yet. `docs/vision.md`, `docs/glossary.md`, `docs/architecture.md`, and `docs/use-cases/` hold the plan.
- Production is `https://lucencies.sam-vanwilligen.workers.dev` with the `lucencies` D1; Previews share the `lucencies-preview` D1. `docs/deployment.md` describes both.
- The first version still runs on the `leaves` Worker and MongoDB Atlas; nothing deploys to it. The launch issue deletes it.
- The backlog is issues #7 to #14, labeled `mvp`, in build order.

## Next

1. #7 Accounts and #8 Templates, in one PR.
2. #9 Stories.

`docs/ceo-todo.md` lists what each issue needs from the CEO first. #13 waits on the CEO's visual direction; make no mockup before it.

## Parked

- The licence. `README.md` and `package.json` say ISC.
- Sharing a Story or Template, text search, and touch-first drag and drop.

## Gotchas

- `gh pr merge` is blocked by `.claude/hooks/require_reviews.py` until the review PASS comments name the head commit. Re-review after every push.
- An unquoted `: ` in an agent `description` breaks loading. Agent, skill, and hook changes need a session restart.
- The blackbox-tester runs only what `.claude/project.json` allows. Escape backslashes in its `safeFlags` regexes as `\\`.
- A user hook caps `CLAUDE.md` at 500 words.
- Every push to `main` deploys through Cloudflare Workers Builds; every other branch gets a Preview.
- `compatibility_date` cannot pass what the pinned `@cloudflare/vitest-plugin` runtime supports, or `npm test` fails to start.
- After a change to `wrangler.jsonc`, run `npm run types` and commit `worker-configuration.d.ts`; `npm run typecheck` fails on a stale one.
- Better Auth needs the `nodejs_compat` flag in `wrangler.jsonc`, in production and in `previews`.
- A binding goes in `wrangler.jsonc` twice: at the top level and under `previews`.
- The first schema change needs a migration test setup and a way to migrate the Preview D1; table-tapes has both (`tests/api/apply-migrations.ts`, `wrangler.preview-migrations.jsonc`).
- Run a black-box spec against a Preview with `BASE_URL=<preview url> npm run test:blackbox`.
- The local folder is still named `LeavesApp`; the repository is `sandervw/lucencies`.
- `frontend/.env` and `backend/.env` hold the first version's secrets, untracked.
