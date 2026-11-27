---
name: handoff
description: Current project state, next work, parked questions, and gotchas. Use at the start of every session, and update it when the state or next work changes.
---

# Handoff

Current state and next work. Rewrite this file (`.claude/skills/handoff/SKILL.md`) when stale; never log history.

## State

- The refactor to Lucencies is planned and no code for it exists. `docs/vision.md`, `docs/glossary.md`, `docs/architecture.md`, and `docs/use-cases/` hold the plan.
- The first version still runs in production from `frontend/`, `backend/`, and `worker/`; `docs/deployment.md` describes it. Its code fails the `simple-code` checks, and CI checks only `.claude`, `docs`, `tests/blackbox`, and `.dependency-cruiser.cjs`.
- Of the commands in `CLAUDE.md`, only `npm run dev` and `npm run check:architecture` exist; the rest arrive with the scaffold issue.
- The backlog is issues #6 to #14, labeled `mvp`, in build order.

## Next

1. #6 Scaffold the refactor. It also renames the repository to `lucencies`, makes it private, and renames the Worker.
2. #7 Accounts, then #8 Templates and #9 Stories.

`docs/ceo-todo.md` lists what each issue needs from the CEO first. #13 waits on the CEO's visual direction; make no mockup before it.

## Parked

- The licence. `README.md` and `package.json` say ISC.
- Sharing a Story or Template, text search, and touch-first drag and drop.

## Gotchas

- `gh pr merge` is blocked by `.claude/hooks/require_reviews.py` until the review PASS comments name the head commit. Re-review after every push.
- An unquoted `: ` in an agent `description` breaks loading. Agent, skill, and hook changes need a session restart.
- The blackbox-tester runs only what `.claude/project.json` allows. Escape backslashes in its `safeFlags` regexes as `\\`.
- A user hook caps `CLAUDE.md` at 500 words.
- The checker's ESLint config resolves `eslint` and `typescript-eslint` from the root `node_modules`; run `npm install` at the root first.
- Every push to `main` deploys through Cloudflare Workers Builds.
- The `Workers Builds: leaves` check fails on every branch other than `main`: its branch build runs `npm run build`, which the root `package.json` lacks.
- Production MongoDB holds one unverified user and no trees; nothing migrates.
