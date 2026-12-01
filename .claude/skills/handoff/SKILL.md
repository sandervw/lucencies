---
name: handoff
description: Current project state, next work, parked questions, and gotchas. Use at the start of every session, and update it when the state or next work changes.
---

# Handoff

Current state and next work. Rewrite this file (`.claude/skills/handoff/SKILL.md`) when stale; never log history.

## State

- Accounts (#7), Templates (#8), Stories (#9), and export and import (#10) are live: Start and Add from Template, word limits with the hard stop, Done, the Archive, Story files, and Template files.
- The landing page, Sample, Terms, Privacy (#11), Pricing, the Account page, billing, the Word allowance, and account deletion (#12) are live.
- Production is `https://lucencies.sam-vanwilligen.workers.dev` with the `lucencies` D1; Previews share the `lucencies-preview` D1. Both hold their secrets and both migrations. `docs/deployment.md` describes both.
- Mail sends from `mail.lucencies.com` through Resend, with the sending-only key `lucencies-worker`.
- The first version still runs on the `leaves` Worker and MongoDB Atlas; nothing deploys to it. The launch issue deletes it.
- Billing runs on the sandbox of the `Lucencies` Stripe account, in production too, until launch: a test card buys the paid plan there. `docs/deployment.md` lists what it holds.
- The backlog is issues #13 and #14, labeled `mvp`, in build order.

## Next

1. #13: the signed-off look is built into every screen on the `visual-mockups` branch. The CEO checks its Preview against `/docs/mockups/editor.html` before the merge. Still open in #13: the phone layout with tap controls (UC-54) and the top bar marking the current page (UC-55); each needs a mockup the CEO signs off first.
2. #14 Launch: live Stripe keys and prices replace the sandbox, and the `privacy@lucencies.com` mailbox on the legal pages must exist.

`docs/ceo-todo.md` lists what each issue needs from the CEO first.

## Parked

- The licence. `README.md` and `package.json` say ISC.
- Sharing a Story or Template, text search, and touch-first drag and drop.
- Google sign-in is built and off; it turns on when the CEO's Google OAuth client is set as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- `sparse.css` has no small-screen layout until #13. On a phone the right sidebar is off the screen. The specs run at desktop width.
- A paste that passes a Leaf's Room is refused whole.
- The differences from the first version the CEO has left in place: plain text boxes, export buttons, Blank leaves in a Template copy, the short left sidebar, the level limits, and the Done tick.
- Node text is a plain text box; TipTap is in the architecture but not installed.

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
- D1 allows 100 bound parameters a statement; `src/api/stores/trees.ts` chunks its inserts and deletes.
- The edit hook also fails a boolean parameter and a function past complexity 8.
- A black-box spec types into a limited Leaf with `pressSequentially`; `fill` is a paste.
- Add from Template has its own route, and the editor reloads the Story after it.
- The black-box specs for accounts run on a local host only.
- dnd-kit swallows a click for 50 ms after a drop; a spec's next click uses `delay`.
- The user signs in to Stripe with Google; only the Claude in Chrome extension reaches its dashboard.
- `.dev.vars` holds the Stripe sandbox key, untracked. Stripe's webhooks never reach a local host.
- Production, each Preview, and local share one Stripe sandbox; a webhook acts only on a Subscription whose `metadata.origin` is its own site.
- Paying, UC-50, and UC-52 are checked by hand; the specs stub checkout.
- Run a black-box spec against a Preview with `BASE_URL=<preview url> npm run test:blackbox`.
- The Turnstile widget `Lucencies` allows `lucencies.com` and `sam-vanwilligen.workers.dev`; its site key is in `src/web/frame/Turnstile.tsx`.
- `frontend/.env` and `backend/.env` hold the first version's secrets, untracked.
- The first version's source is in git history: `git show 0083b21^:frontend/src/<path>`. Read its screen before building or changing one here.
- The editor's child list scrolls in its own box; a spec's drop follows its target with `finishDrag`.
- Vite can keep serving a stale module after many edits; restart `npm run dev`.
- `src/web/frame/cutouts.ts` paints every `.container`, button, modal, and search list as a background image. A new kind of box needs its class in `CUT` there and its two colours in `sparse.css`.
- A cut-out's shape sits a few pixels inside its box.
- Generate a new background painting with the `image` skill.
