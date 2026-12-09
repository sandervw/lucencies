---
name: handoff
description: Current project state, next work, parked questions, and gotchas. Use at the start of every session, and update it when the state or next work changes.
---

# Handoff

Current state and next work. Rewrite this file (`.claude/skills/handoff/SKILL.md`) when stale; never log history.

## State

- Accounts (#7), Templates (#8), Stories (#9), and export and import (#10) are live: Start and Add from Template, word limits with the hard stop, Done, the Archive, Story files, and Template files.
- The landing page, Sample, Terms, Privacy (#11), Pricing, the Account page, billing, the Word allowance, and account deletion (#12) are live.
- Sharing (#54) is live: a Writer with a Pen name publishes a Story or shares a Template at a Share link, `/read/<token>`, and the Account page lists the links.
- Production is `https://lucencies.com` with the `lucencies` D1; Previews share the `lucencies-preview` D1. Both hold their secrets and all five migrations. `docs/deployment.md` describes both.
- Mail sends from `mail.lucencies.com` through Resend, with the sending-only key `lucencies-worker`.
- Billing in production runs on the live mode of the `Lucencies` Stripe account; Previews and local use its sandbox. `docs/deployment.md` lists what each holds.
- A Writer's stored text stops at the Storage ceiling, 32 MB.
- Google sign-in is on in production, through the `Lucencies web` OAuth client in the CEO's `lucencies` Google Cloud project.
- The cel look is live on every screen in both themes, with a phone layout. `docs/mockups/` holds the cel look the CEO signed off; the app's layout differs from theirs.
- Achievements (#55) are live: Writing time, Typed words, Story badges, likes, and Reading time, on the Achievements page. `docs/use-cases/achievements.md` holds the rules and the open list.
- The 14 hidden achievements live only in the production D1's `hidden_achievements` table. Keep them out of the repository and GitHub.
- Node text takes bold, italics, and lists in a TipTap box; core reads the Markdown lines.
- The MVP is launched; the one open issue is #56, a listed library of shared work.

## Next

Nothing is queued; the CEO names the next work.

## Parked

- Text search, and a listed library of shared work (#56).
- The phone layout is checked only in an emulated phone.
- A paste that passes a Leaf's Room is refused whole.
- The differences from the first version the CEO has left in place: plain text boxes, export buttons, Blank leaves in a Template copy, the level limits, and the Done tick.

## Gotchas

- `gh pr merge` is blocked by `.claude/hooks/require_reviews.py` until the review PASS comments cover the head commit. A Simplicity or Architecture PASS holds while no code file changes; a Security PASS names the head commit.
- An unquoted `: ` in an agent `description` breaks loading. Agent, skill, and hook changes need a session restart.
- The blackbox-tester runs only what `.claude/project.json` allows. Escape backslashes in its `safeFlags` regexes as `\\`.
- A user hook caps `CLAUDE.md` at 500 words, and a commit hook asks for a reread of every changed doc.
- Every comment is 12 words or fewer; the edit hook counts them.
- Every push to `main` deploys through Cloudflare Workers Builds; every other branch gets a Preview.
- A Story's text or name save carries its Writing time and Typed words in the `x-writing-beat` header; the Worker's clock caps both.
- A Writer's stats are one JSON row with a `version`; every change is a read, a core change, and a write that lands only if the version held.
- `npm run db:seed:local` gives the local database one hidden achievement, "Test secret", for UC-72; the real ones live only in the `hidden_achievements` table.
- A walk-through earns Typed words only at a person's pace: keys a tenth of a second apart, and different words.
- A new page path goes in `src/core/site/pages.ts`; the type check then asks for its title and its screen.
- `notices/seen` takes at most 90 ids.
- `compatibility_date` cannot pass what the pinned `@cloudflare/vitest-plugin` runtime supports, or `npm test` fails to start.
- After a change to `wrangler.jsonc` or a wrangler upgrade, run `npm run types` and commit `worker-configuration.d.ts`; `npm run typecheck` fails on a stale one.
- A binding goes in `wrangler.jsonc` twice: at the top level and under `previews`.
- A schema change needs `npm run db:generate`, then the migration on the Preview D1 (`docs/deployment.md`), then the CEO's yes for production.
- D1 allows 100 bound parameters a statement; `src/api/stores/trees.ts` chunks its inserts and deletes.
- The edit hook also fails a boolean parameter and a function past complexity 8.
- A black-box spec types into a limited Leaf with `pressSequentially`; `fill` is a paste.
- A Node's text box is a TipTap editor; specs read it with `toHaveText`.
- Add from Template has its own route, and the editor reloads the Story after it.
- A Share link's page and routes are rate limited per address; a spec that opens many sends its own `cf-connecting-ip`.
- A published Story counts toward the Storage ceiling.
- The sidebar's Publish button reloads the Share links after each stored Edit.
- The black-box specs for accounts run on a local host only.
- dnd-kit swallows a click for 50 ms after a drop; a spec's next click uses `delay`.
- The user signs in to Stripe with Google; only the Claude in Chrome extension reaches its dashboard.
- `.dev.vars` holds the Stripe sandbox key, untracked. Stripe's webhooks never reach a local host.
- Each Preview and local share one Stripe sandbox; a webhook acts only on a Subscription whose `metadata.origin` is its own site.
- The sandbox's webhook endpoint for `lucencies.com` is disabled.
- Paying, UC-50, and UC-52 are checked by hand in the sandbox; the specs stub checkout.
- Never make a test payment on production.
- The CEO's Google account is on the paid Plan by hand in production, with no Stripe Subscription; its Manage billing button fails.
- The CEO keeps the `StorymakerApps` MongoDB Atlas project, the first version's paused dev database.
- `npm run test:blackbox` builds the app and serves it on port 4173; a server already there fails the run.
- Run the walk-throughs against a Preview with `BASE_URL=<preview url> npm run test:blackbox`.
- CI runs `npm test` and `npm run test:blackbox`; `docs/use-cases/README.md` says which layer tests what.
- A spec passes `evaluate` a string; its tsconfig has no browser types.
- The Turnstile widget `Lucencies` allows `lucencies.com` and `sam-vanwilligen.workers.dev`; its site key is in `src/web/frame/Turnstile.tsx`.
- `frontend/.env` and `backend/.env` hold the first version's secrets, untracked.
- `privacy@lucencies.com` forwards through Cloudflare Email Routing to the Resend inbox `privacy@mail.lucencies.com`.
- Resend is at its plan's domain limit; `lucencies.com` itself is not a Resend domain.
- A second sandbox, `Lucencies sandbox`, is empty; the app uses the sandbox of `Lucencies`.
- The repository is public. A fork's pull request runs CI with no secrets; never check one out locally.
- The first version's source is in git history: `git show 0083b21^:frontend/src/<path>`. Read its screen before building or changing one here.
- Signed in on a wide screen, the page never scrolls: the centre column and the Shelf do, only under the pointer. A spec's drop follows its target with `drag`.
- The node in focus holds its children's cards; a spec reads its own marks through `:scope > :not(ul)`.
- The editor shows no saving status; a spec waits on `data-saving` on the editor's `main`.
- The Phone walk-through runs in the `phone` Playwright project; every other one runs in `desktop`.
- A landing spot's colours change with its class; `cutouts.ts` repaints a box when its class changes.
- Vite can keep serving a stale module after many edits; restart `npm run dev`.
- `src/web/frame/cutouts.ts` paints every `.container`, button, modal, and search list as a background image. A new kind of box needs its class in the first rule of `frame/cutouts.css`, and its two colours there.
- A `main` with `container` spaces its children by one rule in `frame/pages.css`; `page-reading` and `page-form` centre it, and `page` fills the centre column.
- The landing page's words sit inside the Sample's card; `main.tsx` hands them to `SampleStory`.
- Scrollbars are styled by `::-webkit-scrollbar`; a `scrollbar-color` on any box turns that styling off in Chrome.
- One rule scrolls every column: hover switches its `overflow-y` to show the scrollbar, and a scroll-driven animation fades each edge with content past it. The mask must leave the scrollbar's strip whole. Headless Chromium draws no scrollbars; check them in the browser pane.
- `Clamp` cuts every text box at its lines; a Leaf in focus fills the column by flex rules under `.fits-screen`.
- `docs/mockups/scrollbars/` holds the signed-off clamp look; its pages open only under `npm run dev`.
- A cut-out's shape sits a few pixels inside its box.
- Generate a new background painting with the `image` skill, then save it as AVIF at quality 55, with a 3:4 middle crop for tall screens and a 32 px inline sketch in `frame/theme.css`.
- `index.html` sets the remembered theme before the first paint and stores each change; its script's hash is in `src/api/security-headers.ts`.
- Fonts are self-hosted in `src/web/fonts/`; `index.html` preloads the two that every screen uses.
