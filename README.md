# Lucencies

A web app for writing fiction inside a structure. A writer builds a reusable Template tree, drags it into a Story, writes each leaf under a hard word limit, and exports the result as Markdown.

## How it works

1. A **Template** is an outline: a root and nested branches, each with a note and a word weight.
2. Dragging a Template onto Stories makes a **Story** with the same branches and an empty leaf under each bottom branch.
3. The writer sets the Story's **word limit**. Word weights split it down the tree, and a leaf refuses words past its limit.
4. Stories export as Markdown and Templates as JSON, and both import again.

## Status

The stack and folder layout are in place and deploy on every merge; [docs/deployment.md](docs/deployment.md) describes how. The features are planned in `docs/` and tracked in the issues labeled `mvp`.

## Run it locally

You need Node.js 24 and Python 3.10 or newer. Commands are the same on Windows (Git Bash) and Linux.

```bash
npm ci
npm run db:migrate:local
npm run dev
```

`npm run dev` serves the app at the printed local URL, with the API under `/api/`. Local data lives in `.wrangler/state`.

```bash
npm test                    # rule tables and server tests
npm run test:blackbox       # browser walk-throughs (Playwright)
npm run typecheck           # TypeScript
npm run check:architecture  # import boundaries
```

## Stack

One Cloudflare Worker serves a Vite React SPA and a Hono API. Data lives in D1 through Drizzle. Better Auth handles accounts, Turnstile the bot check, Stripe the subscription, and Resend the email.

## Documentation

- [docs/vision.md](docs/vision.md): what Lucencies is and who it is for.
- [docs/glossary.md](docs/glossary.md): the names used in code, issues, and the UI.
- [docs/architecture.md](docs/architecture.md): contexts, storage, routes, and folder layout.
- [docs/use-cases/](docs/use-cases/README.md): what a user does and sees; every test names the ones it proves.
- [docs/research/](docs/research/README.md): the tradeoffs behind each decision.
- [CLAUDE.md](CLAUDE.md): how the CTO agent works in this repo.

## License

Copyright © 2026 Oddsco. All rights reserved.

## Author

Sander VanWilligen
