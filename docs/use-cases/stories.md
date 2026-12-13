# Stories and word limits (UC-21 to UC-32, UC-94 to UC-96)

Actors and terms are in [README.md](README.md).

**UC-21 Start from a Template.** Pre: a Template with nested branches, text, and weights. Steps: On Stories, drag the Template from the right sidebar into the list.
Expected: A new Story shows in the Stories list with the Template's name. Opened, it has the same branches, text, and weights, and one empty leaf named "Untitled" under each branch that had no children. Its word count is 0.

**UC-22 Create an empty Story.** Steps: On Stories, drag a named create card into the list and open the Story. Drag a named create card into the root's list, open that node, and drag another into its list.
Expected: The Story shows in the list and holds the new nodes, a branch with one leaf.

**UC-23 Add from a Template.** Pre: a Story, and a Template with a branch that has a branch of its own. Steps: Open a node of the Story and drag the Template's branch from the right sidebar into its list.
Expected: The node lists a copy of the branch. Everything under the branch sits under the copy, with the same empty leaves as in UC-21.

**UC-24 Set a word limit.** Pre: a Story started from a Template whose two branches are weighted 60 and 40. Steps: Set the Story's word limit to 1,000.
Expected: The branches show limits of 600 and 400, and each leaf, in its branch's list, shows its branch's limit.

**UC-25 Write in a leaf.** Steps: Type twenty words into a leaf, click away, and reload.
Expected: The leaf's word count rises with each word typed and reaches 20, and so do its parents' counts. The text is kept after the reload.

**UC-26 Hard stop.** Pre: a leaf with a word limit of 10. Steps: Type ten words, then keep typing. Delete two words and type three.
Expected: The eleventh word is refused. After deleting, two more words are accepted and the third is refused.

**UC-27 Shared limit.** Pre: a branch with a limit of 10 and two leaves weighted 100. Steps: Type six words in the first leaf, then type in the second.
Expected: The second leaf refuses its fifth word.

**UC-28 Over the limit.** Pre: a leaf holding 20 words in a Story. Steps: Lower the Story's word limit so the leaf's limit is 10.
Expected: The leaf shows as over its limit. Typing new words is refused and deleting works.

**UC-29 Tick done.** Pre: a branch with two leaves. Steps: Tick the first leaf done, then the second, then untick one.
Expected: The branch shows done only while both leaves are ticked. The Story shows done, in the editor and on the Stories list, only while every leaf is.

**UC-30 Edit a Story's structure.** Pre: a Story started from a Template. Steps: Rename a node, add a new leaf under a branch, drag a leaf above its sibling, and drag a branch with a leaf that holds words to the bin.
Expected: Each change is kept after a reload, and the Story's word count drops by the deleted leaf's words.

**UC-31 Leaf to branch and back.** Pre: a leaf holding 20 words. Steps: Add a node under it, then delete that node.
Expected: With the child, the first node shows as a branch, keeps its text as a note, and the Story's word count drops by 20. Without it, the node is a leaf again and the 20 words count again.

**UC-32 Delete a Story.** Steps: Drag a Story from the Stories list to the bin and confirm.
Expected: It leaves the list, and the Account page's word total drops by its word count.

**UC-94 Weight a Story's node.** Pre: a Story with a word limit of 1,000 and a branch with two leaves, all weighted 100. Steps: Open the first leaf, set its word weight to 30, and reload.
Expected: The leaf shows a limit of 300 and keeps its weight of 30 after the reload. In the branch's list, the second leaf still shows a limit of 1,000.

**UC-95 Bold and italics.** Pre: a Story with a leaf, and a Template with a branch. Steps: In the leaf, type `**strong** *soft* plain `, press Ctrl+B, type `loud`, press Ctrl+B, and type ` last`. Select `last`, press Ctrl+I, and reload. In the Template's branch, type `_quiet_` and reload.
Expected: The leaf shows strong and loud in bold, soft and last in italics, and plain as plain text, with no marks showing. It counts 5 words. Both texts keep their look after the reload, and quiet shows in italics.

**UC-96 Lists.** Pre: a Story with a leaf, and a Pen name. Steps: In the leaf, type `- apples`, Enter, `pears`, Enter twice, `1. first`, Enter, `second`, Enter twice, and `**done**`. Publish the Story and open its Share link.
Expected: The leaf shows a bulleted list of apples and pears, a numbered list of first and second, and then done in bold, with no marks showing. It counts 5 words. The Share link shows the same lists and bold word.
