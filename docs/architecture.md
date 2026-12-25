# Architecture

Terms follow [the glossary](glossary.md). Sections 1 and 6 are binding; change them in the same PR as the code that needs it. The boundary check enforces their import rules.

## 1. Contexts, shells, and boundaries

A functional core with adapter shells. One Cloudflare Worker serves the web app and the API.

| Context (`src/core/`) | Owns |
|---|---|
| `trees/` (core domain) | Tree and Node shapes, edits, Levels, Word counts, limits, weights and Room, Done, Start and Add from Template, Story files, Template files, Format versions, the Sample, the published Story and its Parts, the shared Template and its copy |
| `accounts/` | Plans, Word allowances, Tree caps, the Storage ceiling, Pen names, the Share link cap, Prices, who may check out, subscription-to-plan and Billing period mapping, the password minimum, the bot-check header |
| `site/` | The Pages and their addresses, a Tree's page, a Node's focus address, a Share link's page, the Landing, local hosts |
| `achievements/` | Counts, the open achievements and Story badges, Tiers, what earns each, credit for Writing time, Typed words and Reading time, keyboard mash, the Achievements page, notices, a Share link's marks, the Sample's badges |

No context imports another. A shell calls contexts in turn and passes plain values; it makes no rule of its own. A new arrow or a new context changes this section.

| Shell | Runs in | Imports | Does |
|---|---|---|---|
| `src/web/` | browser; home is also rendered at build | React, TipTap, dnd-kit, core | Screens, the API client, Turnstile, file download and upload, the Sample, the Share link's page, timing keystrokes |
| `src/api/` | Worker | Hono, Better Auth, Drizzle, Stripe SDK, Resend, core, `src/db/` | Routes, sessions, ownership, stores, Share link tokens, webhooks, page titles, the sitemap, the clock for credit, the Writer's local time |
| `src/db/` | Worker | Drizzle, core | Schema and migrations only |

**Rules.** `.dependency-cruiser.cjs` holds the import rules; `npm run check:architecture` fails CI on a breach. Core imports only `zod`. It never touches `fetch`, `Date`, `Math.random`, `crypto`, the DOM, or `console`; the architecture review checks that. Wire shapes are exported from core. No `utils`, `helpers`, `manager`, `common`, `shared`, `misc`, or `data` modules.

## 2. Data flows

- **Edit:** the web applies a core edit to its copy and sends the same edit to the API. The API loads the Tree's outline (every column but text), applies the same core edit, and writes the changed rows. A refused edit returns the reason and the web reloads the Tree.
- **Focus:** the tree editor shows one Node, named by the address's hash, with its children as cards; no hash shows the Root.
- **Write:** each keystroke applies a set-text Edit to the web's copy, and the text is sent after a pause in typing. Core counts the words and checks Room. Before every Tree write the API reads the Writer's Plan and Story word total in one query. `accounts` turns them into the Word ceiling (`wordCeilingFor`) and gives the Storage ceiling. Each write sums its Tree's text bytes into `trees.text_bytes`. The batch's last statement fails when the final word total or text bytes are above their ceiling, and D1 rolls the whole batch back.
- **Start from Template:** the API loads the Template, core builds the Story with its Blank leaves, and the store inserts it. It adds no counted words.
- **Add from Template:** the API loads the Story's outline and the Template, core copies the chosen Template Node under the Story's Node, and the web reloads the Story.
- **Lists:** the frame loads the Writer's Trees once a page. Search, the lists, and the Stories shelf read that one copy; a created, deleted, moved, or renamed Tree reloads it.
- **Create:** the screen's carrying state holds the create card's typed name and the name it gives, and empties the typed name when the card lands. A dropped create card sends an add Edit, then a rename; on a list it creates the Tree.
- **Export:** no server call; core turns the loaded Tree into a Story file or Template file and the browser downloads it.
- **Import:** core parses the file in the browser to show errors early; the API parses the same input again before storing it. An imported Story is inserted under the same guard statement, so a refused import stores nothing.
- **Sample:** core runs in the browser on a bundled Story; nothing is sent.
- **Publish:** the API loads the Story and core builds the published Story: one row per Node under the Root, in reading order, with a Leaf's text and no Branch note. The store replaces the Share link's rows in one batch under the write guard. The API makes the token from 128 random bits; republishing keeps it.
- **Share:** sharing a Template stores only its Share link; the link's page reads the Template as it is.
- **Read:** `/read/<token>` is a screen of the app. The Worker looks the token up and answers 404 for one that names no Share link. The page fetches what the link shows, then a published Story one Part at a time as it scrolls, keeping three Parts on the page. The place reached stays in the browser's local storage.
- **Copy a shared Template:** the API reads the Template by its token, core copies it with new IDs, and the store inserts the copy as the caller's own Template.
- **Upgrade:** checkout makes a Stripe Checkout Session with Managed Payments, putting the Writer's ID and the site's origin in the Subscription's metadata. The webhook refetches the Subscription and acts only when its `origin` is the webhook's own; Previews and local share one Stripe sandbox. `accounts` maps the status to the Plan and Billing period.
- **Delete account:** a billable Subscription is cancelled first; if Stripe refuses, nothing is deleted. Deleting the `user` row cascades to everything owned.
- **Typed words and Writing time:** in a Story's editor, core in the browser reads every change to a Node's text or name. It adds the time since the last key when that is 10 seconds or less, and counts a word when a typed space ends it or a pause in typing follows it. A paste or a drop counts none, and core leaves out keyboard mash. The counts ride on the next save of that text or name as a beat, in the `x-writing-beat` header; typing with no pause saves every 5 seconds. A Template and the Sample send none.
- **Credit:** the API stores the Edit, then core credits the beat against the Writer's stats: time is at most the beat's claim, the time since the last beat by the Worker's clock, and 30 seconds; words are at most 200 for each credited minute. The stats are written only if no other write came first. The Worker turns the beat's zone offset into the Writer's local day, hour, and month; only the last day and month written are stored.
- **Earn:** every route that changes a count runs the same step: read the Writer's stats, earned achievements, and the hidden list; apply core's change; store the stats; insert each achievement the new counts earn. A Story's badges are read from its counts and never stored.
- **Notice:** a Writer's screen fetches the earned achievements not yet shown. A credited save answers how many it earned, and the editor fetches again. The frame holds them while keys keep coming, shows them when typing stops for 10 seconds or the Writer leaves the Node, then tells the API they were shown.
- **Hidden achievements:** rows of `hidden_achievements`, never in the repository. The API sends one's name, picture, Tier, and rule only to a Writer who holds it; to anyone else it is a number of dark slots in a category. A local database takes one of its own, "Test secret", from `npm run db:seed:local`.
- **Like:** a signed-in Writer other than the Owner likes a Share link once and may take the like back. The first like of a link by a Writer raises counts for both Writers and, for a Story, the Story's.
- **Reading time:** while another Writer's published Story is in view, the page sends the words reached every 10 seconds. Core credits the time since the last beat, up to the words reached at 100 words a minute, once for each Story. The Writer's stats then take at most the time since their last reading credit, whichever Story it came from.

## 3. Domain model (Trees)

- **Tree:** `id`, `kind` (`template` or `story`), `formatVersion`, the Root, and for a Story `wordLimit` (optional) and `archived`.
- **Node:** `id`, `name` (1 to 120 characters, trimmed), `text` (Markdown lines with only bold, italics, and flat lists; anything else stays text), `wordCount` (the words in its own text), `wordWeight` (1 to 100, default 100), ordered `children`, and for a Story's Leaf `done`.
- **Root, Branch, Leaf:** read from the Tree's kind and shape, never stored. The Root has no parent. In a Template every other Node is a Branch. In a Story a Node with children is a Branch and one without is a Leaf.
- **Template copy:** Start and Add from Template copy every Node and put one Blank leaf under each Node that had no children. A copy that would pass level 6 or the Node cap is refused.
- **Invariants:** one Root; no Node below level 6 in a Story or level 5 in a Template; at most 500 Nodes in a Tree; a Node's text is at most 100 KB in a Story and 4 KB in a Template.
- **Words:** a word is a run of non-space characters, leaving out Markdown's bold, italic, and list syntax, and only a Leaf's text counts. A Leaf that gains a child keeps its text as a note, stops counting, and loses its Done tick. A Branch that loses its last child counts again, which may leave it Over; removing and moving are never refused for that. Word limits, Room, Full, Over, and a Branch's Done are computed from the Tree and never stored.
- **Edits:** each Edit is one of add (always a new Leaf), rename, move, remove (with descendants), set text, set Word weight (any Node but the Root), tick Done, set a Story's Word limit, archive, restore. Each returns a new Tree or a Refusal. Setting text is refused when it adds words past a Leaf's Room; a paste that passes it is refused whole.
- **Format versions:** `formats/` holds one reader per version; each turns stored rows or a Template file into the current Tree. Writers always write the current version. Once a Writer's Tree is saved under a version, that reader is frozen and any change to what a stored Node means adds a new version.

## 4. Storage (D1)

Better Auth owns `user`, `session`, `account`, `verification`. The `user` row's `name` is the Pen name, blank until chosen; only `PATCH /api/me` sets it. Extra `user` fields, all `input: false`: `plan` (`free` or `paid`, default `free`), `stripe_customer_id`, `stripe_subscription_id`, `subscription_status`, `billing_interval`, `current_period_end`, `cancel_at_period_end`.

Timestamps are INTEGER epoch ms; IDs are TEXT; foreign keys cascade on delete. D1 holds rows of at least 2 MB.

| Table | Columns | Keys and indexes |
|---|---|---|
| `trees` | `id`, `owner_id`, `kind`, `name`, `format_version`, `word_limit`, `word_count`, `text_bytes`, `archived`, `created_at`, `updated_at` | FK user; `(owner_id, kind, archived, updated_at)` |
| `nodes` | `id`, `tree_id`, `owner_id`, `parent_id`, `position`, `name`, `text`, `word_weight`, `word_count`, `done` | FK trees, user, parent node; `(tree_id, parent_id, position)` |
| `share_links` | `token`, `tree_id`, `owner_id`, `created_at`, `published_at`, `show_headings`, `name`, `text_bytes` | PK `token`; FK trees, user; one per `tree_id` |
| `published_nodes` | `token`, `part`, `position`, `level`, `name`, `text`, `word_count` | PK `(token, part, position)`; FK share_links |
| `processed_webhook_events` | `event_id`, `type`, `received_at` | PK `event_id` |
| `writer_stats` | `writer_id`, `version`, `stats` | PK `writer_id`; FK user |
| `story_stats` | `tree_id`, `typed_words`, `writing_milliseconds`, `likes_received`, `publishes` | PK `tree_id`; FK trees |
| `earned_achievements` | `writer_id`, `achievement_id`, `earned_at`, `noticed_at` | PK `(writer_id, achievement_id)`; FK user |
| `hidden_achievements` | `id`, `category`, `position`, `name`, `earned_by`, `tier`, `counts`, `threshold`, `shape_path`, `ink_path` | PK `id` |
| `likes` | `token`, `writer_id`, `active`, `created_at` | PK `(token, writer_id)`; FK share_links, user |
| `reading_progress` | `reader_id`, `tree_id`, `words_reached`, `milliseconds`, `last_beat_at`, `finished` | PK `(reader_id, tree_id)`; FK user, trees |
| `filled_leaves` | `writer_id`, `node_id` | PK `(writer_id, node_id)`; FK user |

`nodes.word_count` counts a Node's own text and is written with it; `trees.word_count` sums the Leaves and is summed again in SQL by every save. The Word total is the sum of `trees.word_count` over a Writer's Stories. Schema changes ship as Drizzle migrations; a change to a stored Node's meaning also adds a Format version.

A Story's Share link holds `published_at`, `show_headings`, the published Story's `name`, and the bytes of its text in `text_bytes`; a Template's has no `published_at` or `name`, and keeps the other two at their defaults. A Story has changed since it was published when `trees.updated_at` is later than `published_at`. A published Story is outside the Word allowance and inside the Storage ceiling: the write guard adds every `share_links.text_bytes` to the Writer's text bytes.

`writer_stats.stats` is JSON: a Writer's counts by name and their writing clock, read and written whole. `version` rises with every write, and a write lands only on the version it read. Counts only go up. A Story's counts in `story_stats` go with the Story; the Writer's stats keep the best any Story reached. An unpublished Story's likes go with its Share link. `likes.active` is false for a like taken back; liking again counts nothing new. `filled_leaves` lets a Leaf count once.

The Tree cap is 200 Templates and 200 Stories on every Plan; `accounts` owns it and answers whether a Writer may add a Tree. `accounts` also owns the Share link cap and answers whether a Writer may add a Share link.

## 5. API routes

JSON; errors are `{ error: { code, message } }`; missing or foreign objects return 404, and a Refusal returns 422 with its reason. Rate limits are Workers rate-limit bindings: per IP for auth and for a Share link's page and routes, per Writer elsewhere. Every answer under `/read/` and `/api/read/` carries `Cache-Control: no-store`.

| Method | Path | Auth | Checks |
|---|---|---|---|
| GET | `/` | optional session | Redirects a Writer to `/stories`; anyone else gets the landing page |
| ALL | `/api/auth/*` | Better Auth | Rate limit and Turnstile on sign-in, sign-up, reset, resend verification; rate limit on Google sign-in |
| GET | `/api/sign-in-options` | none | Whether Google sign-in is on |
| GET | `/read/:token` | none | Rate limit per IP; the app's page, or 404 for a token that names no Share link |
| GET | `/api/me` | session | Plan, Billing period, Word total, Word allowance, Pen name |
| PATCH | `/api/me` | session | Sets the Pen name |
| DELETE | `/api/me` | session | Typed confirmation; cancels billing first, deletes nothing if that fails |
| GET | `/api/trees?kind=&archived=` | session | Owner filter; Roots only, each with its text and Word count |
| GET | `/api/trees/template-branches` | session | Owner filter; every Node under the Roots of the Owner's Templates |
| POST | `/api/trees` | session | An empty Tree, a Story from the Owner's Template, or an imported file; 2 MB cap, core parse, Tree cap for the kind made, write guard |
| GET, DELETE | `/api/trees/:id` | session | Owner |
| PATCH | `/api/trees/:id` | session | Owner; one core edit; write guard; a Story's set-text or rename may carry a beat, which is credited and answered with what it earned |
| POST | `/api/trees/:id/template-copies` | session | Owner of the Story and the Template; Add from Template, naming the Template Node; write guard |
| GET | `/api/share-links` | session | Owner filter; every Share link with its Tree's name and kind |
| PUT | `/api/share-links/:treeId` | session | Owner; a Pen name; the Share link cap when it adds a link; publishes or republishes a Story under the write guard, or shares a Template |
| PATCH | `/api/share-links/:treeId` | session | Owner; shows or hides a published Story's headings |
| DELETE | `/api/share-links/:treeId` | session | Owner; ends the Share link |
| GET | `/api/read/:token` | none | Rate limit per IP; what the Share link shows: a published Story's name and Parts, or a shared Template; the Pen name |
| GET | `/api/read/:token/parts/:part` | none | Rate limit per IP; one Part of a published Story |
| POST | `/api/read/:token/copies` | session | Copies a shared Template into the caller's Templates; Tree cap, write guard |
| GET | `/api/read/:token/marks` | optional session | Rate limit per IP; a Story's badges as symbols, the like count, and whether the reader is a Visitor, the Owner, or a Writer who liked it |
| PUT, DELETE | `/api/read/:token/like` | session | Likes the Share link or takes the like back; refused for the Owner |
| POST | `/api/read/:token/reading` | session | A reading beat on a published Story; nothing for the Owner |
| GET | `/api/achievements` | session | The Writer's Achievements page |
| GET | `/api/achievements/notices` | session | Earned achievements not yet shown |
| POST | `/api/achievements/notices/seen` | session | Marks the named achievements as shown |
| GET | `/api/achievements/stories/:treeId` | session | Owner; the Story's badges with their names |
| POST | `/api/billing/checkout` | session | `accounts` allows a verified Writer on the free Plan; `interval`; returns the Checkout URL |
| POST | `/api/billing/portal` | session | Has a Stripe customer; returns the portal URL |
| POST | `/api/webhooks/stripe` | signature | 1 MB cap, raw body, idempotent, own origin only |
| GET | `/api/local-mail?to=` | none | Local host without `RESEND_API_KEY` only; returns captured auth mail |

## 6. Folder layout

One folder per context, one public `index.ts` each; the rest is private.

```
src/
  core/                 pure; no I/O, clock, randomness
    trees/
      index.ts          public: Tree and Node types, edits, word rules, files, sample, sharing
      formats/          one reader per Format version
    accounts/index.ts   public: Plan, allowances, Pen name, prices, subscription mapping, Billing period, deletion, MeResponse
    achievements/index.ts  public: counts, the open list, Story badges, credit, typing, reading, the page, notices, marks
    site/index.ts       public: Page addresses, a Tree's page, a Share link's page, the Landing, local hosts
  web/                  React SPA (Vite)
    main.tsx            picks a screen from the path
    HomeScreen.tsx      home, which the build also renders
    landing/ lists/ tree-editor/ account/ achievements/ pricing/ legal/ read/
    api-client/         the only fetch calls
    frame/              top bar, search, the Writer's Trees, theme toggle, carrying, landing spots, archive area, bin, both sidebars, modals, Turnstile, icons, cut-outs, badges, notices
    backgrounds/        the painting behind every screen, one per theme, and its middle for tall screens
    fonts/              Poppins and Grandstander, served from this site
  api/                  Hono entry, routes/, guards/, stores/, auth/
  db/                   schema.ts, auth-schema.ts
migrations/             Drizzle SQL
scripts/prerender.mjs   builds the home page's HTML after vite build
tests/
  rules/                rule tables on core: no browser, server, or clock
  integration/          storage, auth, billing, older Format versions
  blackbox/             Playwright walk-throughs, one per area
public/
.dependency-cruiser.cjs
wrangler.jsonc  vite.config.ts  vitest.config.ts  drizzle.config.ts
```

Each `src/api/stores/` function that reads or writes rows takes the Owner's `ownerId` or, for a Writer's own rows, the `writerId` first. The exceptions are `stores/shared-pages.ts` and `stores/share-link-marks.ts`: their functions take a Share link's token first and return only what that link shows. `selectStoryCounts` takes the ID of a Story its caller has already found. A screen imports only itself, `api-client/`, `frame/`, and core, and holds no business rules.

**Stylesheets** are code. A component's stylesheet sits beside it, named after it, and only that component imports it. A class two or more components render is a part: frame's parts (theme, fonts, elements, layout, columns, pages, cards, buttons, fields, modals, navbar, lettering, story badges) load once from `main.tsx`; a screen's parts load from its page. No stylesheet imports another, and no two set the same property on one element at equal specificity. `cutouts.css` names what gets a cut-out and holds its colours: ink, paint, and a Done card's specks; `cutouts.ts` reads them.

## 7. Security

- **Auth.** Better Auth, pinned exactly; a session starts only after email verification; `HttpOnly`, `Secure`, `SameSite=Lax` cookies. Google links to a password account only when both verified the same email. Google is off without its secrets and on previews.
- **Ownership and allowance.** Server-side on every route, tested with a second Writer.
- **Share links.** A token is the only key to its page: 128 random bits from the Worker's `crypto`, never listed. Its routes need no session, are rate limited per IP, and answer 404 for a dead token. They return the published Story or the shared Template and the Owner's Pen name, never an ID, an email, or a Google name. With headings off, no Node name leaves the server. The page asks not to be indexed and is never cached.
- **Input.** Body size is checked before parsing; core parsers reject unknown keys, bad numbers, and Trees past the Node or Level caps. Node text renders through the editor, or as React elements read by core on a Share link's page; no `dangerouslySetInnerHTML`.
- **Achievements.** The server's clock is the only source of time: a browser's claim can lower a credit, never raise it. Typed words are the browser's count, capped by credited time, so a script that types as slowly as a person is credited like one. Hidden achievements are stored only in D1 and sent only to their holders; the repository shows which counts exist, never a hidden name, number, Tier, or picture. A found picture is two path strings drawn as SVG paths.
- **Webhooks.** Body capped at 1 MB, raw-body signature, dedupe on event ID, state fetched fresh, and only Subscriptions whose metadata names this origin. Production uses a live key; Previews and local use the sandbox key.
- **Test keys.** Turnstile uses Cloudflare's test keys on local hosts only. Local hosts capture mail when `RESEND_API_KEY` is unset; deployed hosts fail on a missing secret.
- **Hosts.** Production answers only on its own origin; its old versions' URLs get 404.
- **Secrets.** `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and optional `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, set with `wrangler secret put`. Never in `wrangler.jsonc`.

## 8. Risks

- **Mid-draft allowance wall.** A free Writer hits the Word allowance while writing. The refusal names the allowance and links to Pricing; export always works.
