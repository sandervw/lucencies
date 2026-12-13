# Glossary

The ubiquitous language of Lucencies, one line per term, grouped by bounded context. Code, issues, use cases, and UI copy use these names. Add a new term here in the same PR that introduces it.

## Trees

- **Tree:** a root Node and all its descendants, owned by one Writer; either a Template or a Story.
- **Owner:** the Writer a Tree belongs to; `ownerId` in code.
- **Node:** one element of a Tree, with a name, a text, and an ordered list of children.
- **Node text:** a Node's text as Markdown lines, read into Blocks; Markdown beyond these terms stays text.
- **Block:** a run of lines of one kind in a Node text: a paragraph, bullets, or numbers.
- **Line:** one line of a paragraph, or one list item, made of Spans.
- **Span:** a stretch of a Line with the same Emphasis.
- **Emphasis:** bold, italics, or both, on a Span.
- **Root:** the top Node of a Tree; it has no parent and names the Tree.
- **Branch:** a Node under the Root that groups; its text is a note. In a Template every Node under the Root is a Branch.
- **Leaf:** a Story's Node under the Root with no children; its text is the writing. Every Node added to a Story starts as a Leaf, becomes a Branch when it gains a child, and is a Leaf again when it loses its last one.
- **Level:** a Node's distance from the top; the Root is level 1; a Story goes down to level 6 and a Template to level 5.
- **Template:** a reusable Tree of Branches, with no Leaves, that gives a Story its structure, notes, and Word weights.
- **Template Node:** any Node of a Template; the Shelf offers them, and Add from Template copies one.
- **Story:** a Tree that holds the writing; started empty, from a Template, or from a Story file.
- **Start from Template:** copy a whole Template into a new Story, adding one Blank leaf under each Node that has no children.
- **Add from Template:** copy one Node of a Template, with everything under it, under a Node of an existing Story, the same way.
- **Shelf:** the Template Nodes the right sidebar offers to copy: whole Templates on the Stories list, and every Template Branch in a Story's editor.
- **Carry:** to hold a card by a drag, or by a tap on its grip, until it is placed, binned, or put back.
- **Landing spot:** a place a carried card may go, shown only while a card is carried.
- **Blank leaf:** the empty Leaf, named "Untitled", that a Template copy adds.
- **Word count:** the words in a Leaf's text; a Branch's or Story's count is the sum of its Leaves.
- **Word limit:** the most words a Node may hold; the Writer sets a Story's, and every other Node's is its parent's limit times its Word weight.
- **Word weight:** a Node's share of its parent's Word limit, 1 to 100 percent; set on any Node under the Root, and copied from a Template into a Story.
- **Room:** the words a Leaf may still take before it or any ancestor reaches its Word limit.
- **Full:** a Leaf with no Room; it accepts only edits that lower its Word count.
- **Over:** a Leaf whose Word count is above its Word limit, after an import, a lowered limit, or a Branch turning back into a Leaf.
- **Done:** a Leaf the Writer ticked; a Branch or Story is Done when every Leaf under it is.
- **Fill:** whether a Node has Room, is Full, or is Over.
- **Tally:** what a Story shows beside a Node: its Word count, Word limit, Room, Fill, and Done.
- **Archive:** the list of Stories a Writer moved out of the Stories list. To archive a Story moves it there, and to restore it moves it back.
- **Edit:** one change to a Tree, applied by core.
- **Refusal:** the answer to a change that breaks a rule, carrying the reason.
- **Sample:** the Story a Visitor edits on the landing page, held in the browser and never saved.
- **Story file:** a Story as Markdown, either with headings (Node names as headings, importable) or text only (Leaf texts in order).
- **Template file:** a Template as JSON, carrying its Format version.
- **Format version:** the number on every stored Tree and Template file that says which reader understands it.
- **Share link:** an unlisted address, `/read/<token>`, where anyone who has it reads one published Story or one shared Template; a Tree has at most one.
- **Publish:** to copy a Story as it is now to its Share link; later Edits reach the link only when the Writer republishes. To unpublish ends the link.
- **Published Story:** the copy a Share link shows: the Story's name, and each Node under the Root with its name and, for a Leaf, its text.
- **Part:** one Node under a published Story's Root with everything under it; the Share link's page fetches a Part at a time.
- **Share:** to show a Template at its Share link as it is now, notes and Word weights included, where a Writer may copy it into their own Templates. To stop sharing ends the link.

## Site

- **Page:** a screen at a fixed address.
- **Tree's page:** a Tree's editor, at its list's address followed by the Tree's ID.
- **Focus address:** the part of a Tree's page address that names the Node in focus.
- **Landing:** the Page a signed-in Writer is sent to, the Stories list.
- **Local host:** a developer's own machine, `localhost` or `127.0.0.1`.

## Achievements

- **Achievement:** a mark a Writer earns once and keeps, for Writing time, Reading time, Typed words, Stories, Templates, or likes.
- **Hidden achievement:** an Achievement whose name, picture, and rule reach only a Writer who holds it; it is kept in the database, never in the repository.
- **Dark slot:** what the Achievements page shows in a category for a Hidden achievement the Writer does not hold: a dark question mark named "???".
- **Tier:** an Achievement's hand-set rarity: Common, Uncommon, Rare, or Legendary.
- **Story badge:** a mark one Story earns for its own Typed words, Writing time, publishing, or likes; it goes when the Story is deleted.
- **Writing time:** the time a Writer's keystrokes change a Story, counted by the server's clock while they come 10 seconds apart or less.
- **Typed word:** a word a Writer typed into a Story; the count only goes up, and a paste, a drop, or an import adds none.
- **Reading time:** the time a signed-in Writer has another Writer's published Story in view, up to its slow-reading length, once for each Story.
- **Like:** a signed-in Writer's mark on another Writer's published Story or shared Template, one for each Share link, which they may take back.
- **Notice:** the message that names a newly earned Achievement, shown once the Writing time clock stops.
- **Counts:** a Writer's running numbers by name; an Achievement is earned when its Counts reach its number.
- **Beat:** what a browser sends for the server to credit: with a save, its Writing time and Typed words; while reading, the words reached.
- **Award:** one Achievement as its Writer sees it: its name, picture, Tier, what earns it, and when it was earned.
- **Filled leaf:** a Leaf that credited typing left holding exactly its own Word limit; it counts once.
- **Reader:** whoever opens a Share link: a Visitor, its Owner, or another Writer. Only another Writer's Like, copy, or Reading time counts.
- **Marks:** what a Share link's page shows beside the work: its Story badges, its count of Likes, and whether the Reader has liked it.

## Accounts

- **Visitor:** a person with no account.
- **Writer:** a person with an account; `writerId` in code.
- **Plan:** `free` or `paid`; the only thing allowance checks read.
- **Word allowance:** the most words a Plan lets a Writer store across all Stories, archived ones included.
- **Word total:** the words a Writer stores across all Stories now.
- **Word ceiling:** the most words a write may leave stored: the Word allowance, or the Word total when it is already higher.
- **Storage ceiling:** the most bytes of text a Writer may store across all Trees and published Stories on any Plan, 32 MB.
- **Tree cap:** the most Trees a Writer may hold on any Plan, 200 Templates and 200 Stories.
- **Pen name:** a Writer's one name, shown in the header and on what they publish or share, 1 to 40 characters; blank until chosen, and a Share link needs one.
- **Share link cap:** the most Share links a Writer may hold on the free Plan, 3; the paid Plan has none.
- **Price:** what the paid Plan costs, $5 for a monthly Interval and $48 for a yearly one.
- **Subscription:** the recurring payment, held at Stripe, whose status decides the Plan.
- **Billable:** a Subscription whose status can still charge; deleting an account cancels it first.
- **Interval:** monthly or yearly billing.
- **Billing period:** a paid Subscription's Interval, its period end, and whether billing stops at that end.
- **Lapsed writer:** a Writer whose paid Subscription ended; everything stays readable, exportable, and deletable, and every Share link stays; adding words past the free Word allowance, or a Share link past the Share link cap, is refused.
