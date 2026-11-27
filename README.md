# Lucencies

A web app for writing fiction inside a structure. A writer builds a reusable Template tree, drags it into a Story, writes each leaf under a hard word limit, and exports the result as Markdown.

## How it works

1. A **Template** is an outline: a root and nested branches, each with a note and a word weight.
2. Dragging a Template onto Stories makes a **Story** with the same branches and an empty leaf under each bottom branch.
3. The writer sets the Story's **word limit**. Word weights split it down the tree, and a leaf refuses words past its limit.
4. Stories export as Markdown and Templates as JSON, and both import again.

## Status

The first version runs in production from `frontend/`, `backend/`, and `worker/`; [docs/deployment.md](docs/deployment.md) describes it. The refactor is planned in `docs/` and tracked in the issues labeled `mvp`. `npm run dev` starts the first version until the scaffold issue replaces it.

## Stack

One Cloudflare Worker serves a Vite React SPA and a Hono API. Data lives in D1 through Drizzle. Better Auth handles accounts, Turnstile the bot check, Stripe the subscription, and Resend the email.

## Documentation

- [docs/vision.md](docs/vision.md): what Lucencies is and who it is for.
- [docs/glossary.md](docs/glossary.md): the names used in code, issues, and the UI.
- [docs/architecture.md](docs/architecture.md): contexts, storage, routes, and folder layout.
- [docs/use-cases/](docs/use-cases/README.md): what a user does and sees; each one is a black-box test.
- [docs/research/](docs/research/README.md): the tradeoffs behind each decision.
- [CLAUDE.md](CLAUDE.md): how the CTO agent works in this repo.

## License

ISC

## Author

Sander VanWilligen
