---
name: handoff
description: Current project state, next work, parked questions, and gotchas. Use at the start of every session, and update it when the state or next work changes.
---

# Handoff

Current state and next work. Rewrite this file (`.claude/skills/handoff/SKILL.md`) when stale; never log history.

## State

- Leaves runs in production: a React and Vite frontend, an Express and Mongoose backend in a Cloudflare Container, one Cloudflare Worker in front. `README.md`, `docs/backend.md`, `docs/frontend.md`, and `docs/deployment.md` describe it.
- The other files in `docs/` are placeholders; nothing about the refactor is decided.
- The existing app code fails the `simple-code` checks. The edit hook checks each file you touch. CI checks only `.claude`, `docs`, and `tests/blackbox`.

## Next

1. Run `/kickoff`.

## Parked

Questions that can wait until after the MVP.

## Gotchas

- `gh pr merge` is blocked by `.claude/hooks/require_reviews.py` until the review PASS comments name the head commit. Re-review after every push.
- An unquoted `: ` in an agent `description` breaks loading. Agent, skill, and hook changes need a session restart.
- The blackbox-tester can run only what `.claude/project.json` allows; until kickoff fills it, it can only read and write specs. Escape backslashes in its `safeFlags` regexes as `\\`.
- The checker's ESLint config resolves `eslint` and `typescript-eslint` from the root `node_modules`; run `npm install` at the root first.
- Every push to `main` deploys through Cloudflare Workers Builds.
- The `Workers Builds: leaves` check fails on every branch other than `main`: its branch build runs `npm run build`, which the root `package.json` lacks.
