# CLAUDE.md

## Project

Leaves is a writing tool. Users build reusable templates in a tree structure (root, branches, leaves), then drag a template onto the Stories page to create a storynode tree. It supports word limits, markdown editing, archiving, and file downloads.

## Owner Rules

- Always refer to me as 'Friend'.
- When I enter the command "start leaves", run `npm run dev` from the repo root without asking for permissions.
- When I give you the command "shut down", close or kill any tasks or processes you are running in the background, then exit.
- Use Context7 to check up-to-date docs when implementing new libraries or frameworks, or adding features using them.
- When adding styling to `frontend/src/sparse.css`, keep your additions to a minimum. Reuse existing CSS and match existing styles.

## Commands

`npm run dev` at the repo root starts the frontend (http://localhost:5173) and the backend together.

Both `frontend/` and `backend/` support `npm install`, `npm run dev`, `npm run build`, `npm run lint`, `npm test`, `npm run test:watch`, `npm run test:ui`, and `npm run test:coverage`.

## Environment

`backend/.env.example` lists the backend variables for `backend/.env`. Use `NODE_ENV=local` on localhost. The frontend requires `VITE_BASEAPIURL` in `frontend/.env`.

## Backend (`backend/src`, TypeScript, Express, Mongoose)

- `routes/` map requests to `controllers/`, which validate input with the Zod schemas in `schemas/controller.schema.ts` and return HTTP responses.
- `services/` hold business logic. `TreeService<T>` provides generic CRUD, and `TemplateService` and `StorynodeService` extend it as singleton instances. `StorynodeService` adds word count, word limit, template-to-tree, and story file logic.
- `models/tree.model.ts` defines `Tree` with `Template` and `Storynode` discriminators, stored in the `trees` collection with a `kind` field.
- `middleware/` holds `authenticate.ts` and the global `errorHandler.ts`. Use the `appAssert` utility for controlled errors.

Access and refresh JWTs live in httpOnly cookies configured in `utils/cookies.ts`. The refresh token is only sent to `/auth/refresh`. The `authenticate` middleware protects `/user`, `/session`, `/template`, and `/storynode`.

## Frontend (`frontend/src`, React, Vite)

- `context/` holds AuthContext, ElementContext, PageContext, TreelistContext, and AddableContext. Always access them through their custom hooks in `hooks/`.
- All backend calls go through the `useAPI` hook: `const { error, isPending, apiCall } = useAPI();`, then `await apiCall('methodName', params)`. Methods live in `services/apiService.js`.
- Components use context hooks at the top, handle loading and error states, and render with a type class plus `container`.
- `sparse.css` is the only stylesheet. Follow the Laws of Sparse CSS at its top. Themes use `[data-theme]` variable overrides.
- `App.jsx` wraps the app in `DndContext`. Drag handling lives in `config/dndConfig.js`, with `Draggable` and `Droppable` wrappers.

## Testing

Backend tests live in `backend/tests/` and use Vitest, MongoDB Memory Server, and supertest. Guidelines are in `backend/tests/README.md`.

Frontend tests live in `frontend/tests/` and use Vitest, React Testing Library, user-event, jsdom, and MSW.

## Deployment

One Cloudflare Worker (`wrangler.jsonc`, `worker/index.ts`) serves the frontend and forwards API paths to the backend, which runs as a Cloudflare Container. Pushes to `main` deploy through Workers Builds; `npm run deploy` deploys manually (Docker must be running). Details are in `documentation/Deployment.md`.
