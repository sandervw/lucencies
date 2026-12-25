# Use cases

Black-box test script for Lucencies. A tester needs only a browser and this folder. Every use case is written from the actor's side: what they do, and what they see or get back. UC IDs are stable; never renumber them. Add a use case only for a goal no existing one covers; another device, input, setting, or failure is a step in that goal's use case.

Each use case reads: `**UC-NN Title.** Steps: ... Expected: ...`

Actors: **Visitor** (no account), **Free writer** (signed in), **Paid writer** (signed in with the paid plan). Unless a use case names another actor, the actor is a Free writer.

Terms: a **Template** and a **Story** are trees of nodes. The top node is the **root**. A Template holds only **branches**, which group and carry notes. In a Story, every node added starts as a **leaf**, which holds the writing; a leaf that gets a child becomes a branch, and is a leaf again when its last child goes. A Story started from a Template is edited like any other. The free plan stores 25,000 words across all Stories; the paid plan stores 2,000,000.

A Writer **publishes** a Story or **shares** a Template at a **Share link**, an address anyone who has it can open with no account. A published Story's link shows the Story as it was when published; a shared Template's link shows it as it is now, and a Writer can copy it. Both show the Writer's **Pen name**, set on the Account page. The free plan keeps 3 Share links.

The editor shows one node at a time, the node in focus: its name, text, and controls, with its children listed inside its card as cards of their own. A card shows the child's name and text; clicking the name opens that child. Long text is cut short: a list card or child card shows 3 lines, a branch or root in focus 6, and a leaf in focus as many as fill the screen. Its last line fades out under a "…"; clicking the "…" or typing in the text shows all of it. The back icon on the node in focus goes to its parent, or from the root to the list. A Template or Story opens on its root. To open a node means to put it in focus. A card is dragged above a sibling to move it, or onto the bin to delete it. The node in focus is dragged by its own handle.

Every signed-in screen has a left sidebar that links to Stories, Templates, the Archive, the Account page, and Achievements; a list or an editor shows the bin under those links while a card is carried. Above the bin, the archive area shows while a Story is carried: its card on Stories or the Archive, or its root in the editor. It archives a Story, and restores an archived one. An editor's left sidebar also holds the export buttons, and under them Publish for a Story or Share for a Template. Lists and editors also have a right sidebar. Its create card takes a name and a text, and is dragged into a list to create what it names: a Template or Story on a list, a branch in a Template, a leaf in a Story. Below it, Stories shows the Writer's Templates, and a Story's editor shows every branch of every Template; each is dragged into the list to copy it. These cards show 2 lines of text, which is read here and edited in its Template; they fill the sidebar to the bottom of the screen. On a wide screen, every page but a Share link's stays still: the middle column and this list scroll, each edge fading out while content hides past it, and a scrollbar shows only under the pointer.

A card is carried by a drag, or by a tap on its grip. While it is carried, landing spots show where it may go: a new Template or Story at the top of its list, and a node at any place among the children. A tap on a landing spot, the archive area, or the bin puts a tapped card down. A phone shows what is held, the archive area, the bin, and Put back at the foot of the screen.

| Area | File | UC IDs |
|---|---|---|
| Try it as a visitor | [visitor.md](visitor.md) | UC-01 to UC-03, UC-57 |
| Accounts | [accounts.md](accounts.md) | UC-04 to UC-13 |
| Templates | [templates.md](templates.md) | UC-14 to UC-20 |
| Stories and word limits | [stories.md](stories.md) | UC-21 to UC-32, UC-94 to UC-96 |
| Search and archive | [lists.md](lists.md) | UC-33 to UC-36 |
| Export and import | [files.md](files.md) | UC-37 to UC-43 |
| Plans and billing | [billing.md](billing.md) | UC-44 to UC-50 |
| Account deletion | [deletion.md](deletion.md) | UC-51, UC-52 |
| Appearance and navigation | [appearance.md](appearance.md) | UC-53 to UC-56, UC-97 |
| Sharing | [sharing.md](sharing.md) | UC-58 to UC-71 |
| Achievements | [achievements.md](achievements.md) | UC-72 to UC-93 |

## Where each use case is tested

Every test names the use cases it proves. Each rule is tested once, at the cheapest layer that sees it.

- `tests/rules/`: rule tables on core, with no browser, server, or clock. Word limits, weights, Done, file formats, formatting, Pen names, and the browser's own count of typing.
- `tests/integration/`: server tests. Storage, ownership, allowances, billing, Share links, likes, Reading time, and credit by the server's clock.
- `tests/blackbox/`: browser walk-throughs, one per area.
- By hand: UC-10 on production; paying, UC-50, and UC-52 in the Stripe sandbox on a Preview. The CEO reads the Terms and Privacy text.

## Testing on a local host

- `npm run test:blackbox` builds the app and serves it at `http://localhost:4173`, and the bot check always passes there. The run fails past 90 seconds, its build included.
- Mail is captured: `GET /api/local-mail?to=<address>` returns `{ "mail": [{ "to", "subject", "text" }] }`, oldest first.
- Sign-up, log-in, and reset attempts are limited per client address. Each walk-through sends its own `cf-connecting-ip` request header.
- For UC-48 and UC-49 a walk-through checks that choosing a plan leads to Stripe Checkout; it answers `POST /api/billing/checkout` itself with `{ "url": ... }`.
- The walk-throughs run at desktop width; UC-54 runs on a phone.
- The editor's `main` carries `data-saving`; it is `false` once every change is stored.
- Type into a leaf with a word limit key by key; a paste that passes the limit is refused whole.
- Typed words are credited only at a person's pace; a walk-through that earns them types about ten keys a second.
- `npm run db:seed:local` gives a local database one hidden achievement, "Test secret", which UC-72 shows as "???".
