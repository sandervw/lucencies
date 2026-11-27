# Stack and database

## 1. Question

Which runtime and database does the refactor run on?

## 2. Recommendation

Use the table-tapes stack: one Cloudflare Worker serving a Vite React app and a Hono API, with D1 through Drizzle, Better Auth, Turnstile, Stripe Managed Payments, and Resend. The same CEO and CTO already run it in production, so every hard part (sessions, webhooks, previews, the boundary check) has a working example to copy. It is like building the second house from the first one's blueprints: the surprises are already paid for.

## 3. Comparison

| Option | Fits the need | Connected libraries and services | Development flow | Cost | Maintenance | Reversibility | Rules out |
|---|---|---|---|---|---|---|---|
| **Worker, Hono, D1** | Trees are small rows with an owner and a parent; SQL fits | Drizzle, Better Auth, Stripe, Resend, Turnstile, all proven in table-tapes | `vite dev` runs Worker and local D1 together; a preview per branch | Inside the Workers Paid plan the account already pays for | One vendor, one deploy | D1 is SQLite; data exports as SQL | Mongo-style nested documents |
| **Worker, Hono, MongoDB Atlas** | Keeps the document model | Atlas over the network; Better Auth has a Mongo adapter | Needs a local or cloud Mongo for every dev and test run | Atlas M0 is free, then paid tiers | Two vendors; the Atlas access list stays open to every address because Worker addresses are not fixed | Standard Mongo export | Previews with their own data; single-vendor secrets |
| **Express in a Container, MongoDB Atlas** (today) | Works now | Mongoose, hand-written JWT sessions | Docker needed to deploy | Container memory is billed while awake | Hand-written auth to maintain; cold start of a few seconds after 30 idle minutes | Already built | The pure core and thin shells the refactor wants, without a rewrite anyway |

## 4. Per option

- **D1 limits.** 10 GB per database on Workers Paid and 500 MB on Free; 30 days of point-in-time recovery on Paid. Source: https://developers.cloudflare.com/d1/platform/limits/
- **D1 pricing.** Workers Paid includes 25 billion rows read and 50 million rows written a month and 5 GB of storage, then 0.75 USD per GB-month. Source: https://developers.cloudflare.com/d1/platform/pricing/
- **Size check.** A 100,000-word novel is under 1 MB of text, so 5 GB holds several thousand novels. The per-row size limit could not be confirmed in this pass; one row per node keeps each row to a single leaf's text, so check the limit against the largest allowed leaf during the scaffold.
- **Containers.** Available only on Workers Paid; memory and disk are billed for provisioned size while the instance is awake. Source: https://developers.cloudflare.com/containers/platform/pricing/
- **Tree storage in SQL.** One row per node with `owner_id`, `tree_id`, `parent_id`, and a position. A whole tree loads with one indexed query on `tree_id`, and saving a leaf writes one row.
- **Editor and drag and drop.** TipTap and dnd-kit carry over from the current app; confirm their current versions against their docs in the issue that builds each.
