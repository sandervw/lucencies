---
name: handoff
description: Current project state, next work, parked questions, and gotchas. Use at the start of every session, and update it when the state or next work changes.
---

# Handoff

Current state and next work. Rewrite this file (`.claude/skills/handoff/SKILL.md`) when stale; never log history.

## State

- PR #22 (branch `accounts-and-templates`) holds Accounts (#7) and Templates (#8): sign up, verify, log in, reset, the Templates list, and the tree editor. `main` still serves the placeholder page.
- PR #22 merges after three steps that wait on the CEO's yes: the Resend domain `mail.lucencies.com` (DNS records on the `lucencies.com` zone), the production secrets, and the first migration on the production D1.
- Production is `https://lucencies.sam-vanwilligen.workers.dev` with the `lucencies` D1; Previews share the `lucencies-preview` D1, which has the first migration. `docs/deployment.md` describes both.
- Previews hold their three secrets. Sign-up works only on a local host until the Resend domain exists.
- The first version still runs on the `leaves` Worker and MongoDB Atlas; nothing deploys to it. The launch issue deletes it.
- The backlog is issues #9 to #14, labeled `mvp`, in build order.

## Next

1. Merge PR #22 once the CEO says yes.
2. #9 Stories. It reuses `src/web/tree-editor/` and `src/core/trees/`, adds word counts, limits, and Done, and fills the Stories page and the Story steps of UC-19 and UC-20.

`docs/ceo-todo.md` lists what each issue needs from the CEO first. #13 waits on the CEO's visual direction; make no mockup before it.

## Parked

- The licence. `README.md` and `package.json` say ISC.
- Sharing a Story or Template, text search, and touch-first drag and drop.
- Google sign-in is built and off; it turns on when the CEO's Google OAuth client is set as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- `sparse.css` has no small-screen layout until #13; a phone cuts the tree editor off below level 3.

## Gotchas

- `gh pr merge` is blocked by `.claude/hooks/require_reviews.py` until the review PASS comments name the head commit. Re-review after every push.
- An unquoted `: ` in an agent `description` breaks loading. Agent, skill, and hook changes need a session restart.
- The blackbox-tester runs only what `.claude/project.json` allows. Escape backslashes in its `safeFlags` regexes as `\\`.
- A user hook caps `CLAUDE.md` at 500 words, and a commit hook asks for a reread of every changed doc.
- Every comment is 12 words or fewer; the edit hook counts them.
- Every push to `main` deploys through Cloudflare Workers Builds; every other branch gets a Preview.
- `compatibility_date` cannot pass what the pinned `@cloudflare/vitest-plugin` runtime supports, or `npm test` fails to start.
- After a change to `wrangler.jsonc`, run `npm run types` and commit `worker-configuration.d.ts`; `npm run typecheck` fails on a stale one.
- A binding goes in `wrangler.jsonc` twice: at the top level and under `previews`.
- A schema change needs `npm run db:generate`, then the migration on the Preview D1 (`docs/deployment.md`), then the CEO's yes for production.
- D1 allows 100 bound parameters a statement; a store that inserts many Nodes at once must chunk them.
- The black-box specs for accounts run on a local host only.
- dnd-kit swallows a click for 50 ms after a drop; a spec's next click uses `delay`.
- Run a black-box spec against a Preview with `BASE_URL=<preview url> npm run test:blackbox`.
- The Turnstile widget `Lucencies` allows `lucencies.com` and `sam-vanwilligen.workers.dev`; its site key is in `src/web/frame/Turnstile.tsx`.
- `frontend/.env` and `backend/.env` hold the first version's secrets, untracked.
