# Templates (UC-14 to UC-20)

Actors and terms are in [README.md](README.md).

**UC-14 Create a Template.** Steps: On Templates, create a Template and name it.
Expected: It shows in the Templates list and opens as a root with no children.

**UC-15 Add branches.** Steps: Add two branches under the root and name them. Open the first, add a branch under it, and name it.
Expected: The root lists its two branches in the order added, and the first branch lists its own. None shows a word count or a done tick.

**UC-16 Edit a node.** Steps: Open a node, rename it, type text into it, and set its word weight to 40. Reload.
Expected: The name, text, and weight are kept, and the same node is in focus. A weight of 0, above 100, or not a number is refused with a message.

**UC-17 Move a node.** Steps: On the root, drag a branch above its sibling, then drag it onto another branch. Reload.
Expected: After the first drag the root lists the branch in its new place. After the second it has left the root's list and shows under the other branch once that one is opened, also after the reload.

**UC-18 Delete a node.** Steps: On the root, drag a branch that has children to the bin and confirm.
Expected: A confirmation names the branch. After confirming, the branch has left the root's list and its children are gone with it.

**UC-19 Delete a Template.** Steps: Delete a Template from the Templates list and confirm.
Expected: It leaves the list. Stories started from it are unchanged.

**UC-20 Depth limits.** Steps: In a Template, nest branches until one sits at level 5, then try to add a branch under it. In a Story, try to add a node under a leaf at level 6.
Expected: The first add is refused with a message naming the five-level limit, and the second with one naming the six-level limit.
