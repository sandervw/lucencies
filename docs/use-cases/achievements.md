# Achievements (UC-72 to UC-93)

Actors and terms are in [README.md](README.md). "A second Writer" is another signed-in account. "At a person's pace" means key by key, about four keys a second.

## The rules

- **Writing time** runs while keystrokes that change a Story come 10 seconds apart or less. A longer gap counts for nothing. Leaf text, node names, and branch notes all count; a Template and the Sample earn nothing.
- **Typed words** only go up. A word counts when it is typed, and stays counted when it is deleted. A paste, a drop, and an import earn nothing. Words are credited at no more than 200 a minute of Writing time.
- **Keyboard mash** earns nothing. A word does not count when it repeats the word before it, when it is one character repeated, or when it is four or more plain letters with no vowel or "y".
- **Reading time** runs for a signed-in Writer on another Writer's published Story while the page is in view. One Story gives at most the time its words reached take at 100 words a minute, once.
- **Likes:** a signed-in Writer may like another Writer's published Story or shared Template once, and take the like back.
- An earned achievement is never taken back. A Story's badges go when the Story is deleted.
- The **notice** of a new achievement shows when the Writing time clock stops, or when the Writer leaves the node. Until then only a mark on the Achievements link shows.

## The open achievements

The Achievements page lists the categories in this order. Hidden achievements are not listed in this folder.

| Category | Achievement | Earned by | Tier |
|---|---|---|---|
| Writing time | Moment | 1 minute of Writing time | Common |
| | Sitting | 10 minutes | Common |
| | Hour well spent | 1 hour | Uncommon |
| | Working day | 10 hours | Uncommon |
| | Season | 100 hours | Rare |
| | Vocation | 1,000 hours | Legendary |
| | Settled in | 1 hour in one Story | Uncommon |
| | Devoted | 25 hours in one Story | Rare |
| Reading time | Glance | 1 minute of Reading time | Common |
| | Chapter | 10 minutes | Common |
| | Evening in | 1 hour | Uncommon |
| | Bookworm | 10 hours | Rare |
| | Librarian | 100 hours | Legendary |
| Words | First word | 1 Typed word | Common |
| | First line | 10 | Common |
| | Paragraph | 100 | Common |
| | Scene | 1,000 | Uncommon |
| | Short story | 10,000 | Uncommon |
| | Novelist | 100,000 | Rare |
| | Author | 1,000,000 | Legendary |
| | Under way | 1,000 Typed words in one Story | Uncommon |
| | Long haul | 50,000 Typed words in one Story | Rare |
| Stories | Once upon a time | Start 1 Story | Common |
| | Full desk | Start 10 Stories | Uncommon |
| | Prolific | Start 50 Stories | Rare |
| | Out in the world | Publish 1 Story | Common |
| | Small press | Publish 5 different Stories | Uncommon |
| | Back catalogue | Publish 25 different Stories | Rare |
| Templates | Blueprint | Create 1 Template | Common |
| | Toolbox | Create 10 Templates | Uncommon |
| | By the book | Start or add from a Template once | Common |
| | Creature of habit | Start or add from a Template 25 times | Uncommon |
| | Pass it on | Share 1 Template | Common |
| Social | Kind word | Give 1 like | Common |
| | Generous | Give 25 likes | Common |
| | Patron | Give 100 likes | Common |
| | First reader | Receive 1 like | Common |
| | Following | Receive 25 likes | Common |
| | Beloved | Receive 250 likes | Common |
| | Borrowed | Another Writer copies a Template of yours | Uncommon |
| | Standard issue | Other Writers copy your Templates 25 times | Rare |

## A Story's badges

Each Story earns its own. The Achievements page shows them in their category, after the Writer's own achievements and an inked line, with no tier. Once earned, each says how many Stories hold it.

| Category | Badge | Earned by |
|---|---|---|
| Writing time | First light, Full day, Long season | 1, 10, and 100 hours in a Story |
| Words | Seedling, Sapling, Tree, Old growth | Type 100, 1,000, 10,000, and 50,000 words in a Story |
| Stories | In the open | Publish a Story |
| Social | Noticed, Liked, Loved | 1, 10, and 100 likes on a Story |

## Use cases

**UC-72 The Achievements page.** Pre: a new Writer. Steps: Choose Achievements in the left sidebar.
Expected: The page shows Writing time first, with the note "Because nothing is more precious than time.", then Reading time, Words, Stories, Templates, and Social. Each category shows its total so far, at zero. Every open achievement shows unearned, with its name, what earns it, and its tier. Each hidden achievement shows in its category as a dark question mark, named "???", with the text "Hidden achievement" and no tier. After them, past an inked line, come the category's Story badges, unearned, with what earns each and no tier.

**UC-73 Earn the first word.** Pre: a Story with a leaf. Steps: Type three words into the leaf at a person's pace without stopping. Stop for 12 seconds. Open Achievements.
Expected: While the keys keep coming, a mark shows on the Achievements link and no notice shows. After the stop a notice names "First word". The page shows "First word" as earned, with today's date, and 3 Typed words.

**UC-74 A paste and an import earn no words.** Pre: 0 Typed words. Steps: Paste 200 words into a leaf. Import a Story file that holds 200 words. Open Achievements.
Expected: Both are stored and the Stories show their word counts. The page shows 0 Typed words and no Words achievement.

**UC-75 Keyboard mash earns no words.** Pre: 0 Typed words. Steps: At a person's pace, type "tree" ten times, then "aaaaaa", then "sdfgh".
Expected: The page shows 1 Typed word.

**UC-76 Deleted words stay counted.** Steps: At a person's pace, type ten different words into a leaf, delete them all, and type ten more.
Expected: The page shows 20 Typed words, and "First line" stays earned.

**UC-77 Writing time counts steady typing.** Steps: Type into a leaf for 70 seconds, with no key more than 5 seconds after the last. Open Achievements.
Expected: Writing time shows at least 1 minute and no more than 70 seconds. "Moment" is earned.

**UC-78 The clock stops after ten seconds.** Pre: no Writing time. Steps: Type one word, wait 20 seconds, and repeat five times.
Expected: Writing time shows under 10 seconds. "Moment" is not earned.

**UC-79 Names and notes count; Templates do not.** Pre: no Writing time. Steps: In a Story, rename a node and type a branch's note, at a person's pace, for 20 seconds. In a Template, type a branch's note for 20 seconds.
Expected: After the Story, Writing time and Typed words have both risen. After the Template, neither has changed.

**UC-80 Typing no person could do.** Pre: 0 Typed words. Steps: Type 300 different words into a leaf key by key in under 10 seconds.
Expected: The leaf holds 300 words. The page shows fewer than 40 Typed words.

**UC-81 A Story's badges.** Pre: two Stories. Steps: Type 100 different words into the first Story at a person's pace. Open each Story's root.
Expected: The first Story's root shows its Seedling badge as a small picture with no text; the second shows no badge. Choosing the Seedling opens Achievements at Seedling, earned, held by "1 Story". "Paragraph" is earned.

**UC-82 Deleting a Story keeps achievements.** Pre: UC-81 done. Steps: Delete the first Story. Open Achievements.
Expected: "Paragraph" stays earned and Typed words is unchanged.

**UC-83 Badges on a Share link.** Pre: a Pen name; a Story with its Seedling badge. Steps: Publish the Story. As anyone with the link, open the Share link.
Expected: The page shows the Seedling and In the open badges as pictures. No badge's name, tier, or what earns it is on the page, and no badge of the Writer's account shows.

**UC-84 Story achievements.** Pre: a new Writer with a Pen name. Steps: Start a Story. Publish it. Unpublish it and publish it again.
Expected: Starting earns "Once upon a time" and publishing earns "Out in the world". The page counts 1 Story published after the second publish.

**UC-85 Template achievements.** Pre: a new Writer with a Pen name. Steps: Create a Template with one branch. Drag it into Stories to start a Story. Share the Template.
Expected: "Blueprint", "By the book", and "Pass it on" are each earned in turn.

**UC-86 Like a published Story.** Pre: a published Story; a second Writer. Steps: As the second Writer, open the Share link and choose Like. Reload. Choose Like again to take it back, then like it once more.
Expected: After the first like the page shows it as liked, and still does after the reload. Taking it back clears it. The second Writer has "Kind word"; the first has "First reader" and the Story shows its Noticed badge, and keeps both after the like was taken back.

**UC-87 Who may like.** Pre: a published Story. Steps: As anyone with the link, open the Share link. As the Story's Writer, open it.
Expected: The Visitor is offered "Log in to like" and no like is stored. The Story's own Writer sees no Like button.

**UC-88 Like and copy a shared Template.** Pre: a shared Template; a second Writer. Steps: As the second Writer, open the Share link, choose Like, and choose "Copy to my Templates".
Expected: The page shows the Template as liked. The first Writer has "First reader" and "Borrowed".

**UC-89 Unpublishing ends a Story's likes.** Pre: UC-86 done. Steps: As the first Writer, unpublish the Story and publish it again. As the second Writer, open the new Share link.
Expected: The new link shows the Story as not liked. The first Writer keeps "First reader", and the Story keeps its Noticed badge.

**UC-90 Reading time.** Pre: a published Story of 600 words; a second Writer. Steps: As the second Writer, open the Share link and scroll to its end over 70 seconds. Open Achievements.
Expected: Reading time shows at least 1 minute. "Glance" is earned.

**UC-91 Reading time is capped.** Pre: a published Story of 50 words; a second Writer with no Reading time. Steps: As the second Writer, keep the Share link open and in view for 90 seconds, then open it again for 90 more. As the Story's Writer, open it for 90 seconds. As anyone with the link, open it.
Expected: The second Writer's Reading time is 30 seconds or less after the first visit and unchanged after the second. The Story's own Writer earns none. The Visitor sees nothing about Reading time.

**UC-92 Hidden achievements stay hidden.** Pre: a Writer who holds no hidden achievement. Steps: Open Achievements and read everything the browser was sent.
Expected: Nothing sent names a hidden achievement, shows its picture, or says what earns it. The page shows each as "???".

**UC-93 Earn a hidden achievement.** Pre: a local host; a new Writer and a second Writer. Steps: As the new Writer, start three Stories and open Achievements. As the second Writer, open Achievements.
Expected: A notice names "Test secret". Under Stories, one "???" now shows its picture, name, tier, and what earned it. The second Writer still sees "???".
