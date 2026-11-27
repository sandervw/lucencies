# Backend

The running Express API in `backend/src`, written in TypeScript with Mongoose and Zod. Setup and commands are in the root `README.md`.

## Layers

A request passes through `app.ts`, `routes/`, `middleware/`, `controllers/`, `services/`, and `models/`.

- `server.ts` starts the HTTP server, then connects to MongoDB.
- `app.ts` configures Express, CORS, Helmet, cookies, routes, and the error handler.
- `controllers/` validate input with the Zod schemas in `schemas/controller.schema.ts` and return HTTP responses. `base.controller.ts` builds the shared CRUD controllers.
- `services/` hold business logic. `TreeService<T>` provides generic CRUD and tree traversal, and `TemplateService` and `StorynodeService` extend it. `StorynodeService` adds word count, word limit, template-to-tree, and story file logic.
- `models/tree.model.ts` defines `Tree` with `Template` and `Storynode` discriminators, stored in the `trees` collection with a `kind` field. The other models are user, session, and verification code.
- `middleware/` holds `authenticate.ts` and the global `errorHandler.ts`. Controlled errors use `utils/appAssert.ts`.
- `config/` holds the database connection, the Resend client, and the security settings.
- `constants/` holds error codes, HTTP statuses, verification code types, and environment variables.

## Routes

`authenticate` protects every route outside `/auth`. In production those routes allow 200 requests per minute per IP, and signup and login allow 5 per 15 minutes.

| Method and path | Does |
| --- | --- |
| `POST /auth/signup` | Creates a user and sets both token cookies. |
| `POST /auth/login` | Sets both token cookies. |
| `GET /auth/logout` | Clears both token cookies. |
| `GET /auth/refresh` | Issues a new access token from the refresh token. |
| `GET /auth/email/verify/:code` | Verifies an email address. |
| `POST /auth/password/forgot` | Emails a password reset code. |
| `POST /auth/password/reset` | Sets a new password from a reset code. |
| `GET /user` | Returns the signed-in user. |
| `GET /session` | Lists the user's sessions. |
| `DELETE /session/:id` | Ends one session. |
| `GET /template`, `GET /storynode` | Lists the user's trees, filtered by query. |
| `GET /template/:id`, `GET /storynode/:id` | Returns one element. |
| `GET /template/getchildren/:id`, `GET /storynode/getchildren/:id` | Returns an element's children. |
| `POST /template`, `POST /storynode` | Creates an element, or updates it when the body has an `_id`. |
| `DELETE /template/:id`, `DELETE /storynode/:id` | Deletes an element and its descendants. |
| `POST /storynode/postfromtemplate` | Copies a template tree into storynodes. |
| `GET /storynode/getstoryfile/:id` | Returns the story's text as one file. |
| `GET /` | Reports backend and database health. The Worker serves it at `/health`. |
| `DELETE /test/clear-database` | Empties the database. Exists only when `NODE_ENV=test`. |

## Authentication

- The access token lasts 15 minutes and the refresh token 30 days. Both live in httpOnly cookies configured in `utils/cookies.ts`.
- The refresh token cookie is only sent to `/auth/refresh`.
- Cookies are host-only. `sameSite` is `lax` in production and on localhost, and `secure` is off only on localhost.
- A session lasts 30 days and is extended when less than a day remains.
- Passwords are at least 6 characters and hashed with bcrypt.
- Resend sends the email verification and password reset codes. A reset code expires after one hour.

## Tests

`backend/tests/` uses Vitest, MongoDB Memory Server, and supertest. Guidelines are in `backend/tests/README.md`.
