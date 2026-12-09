# Templates (UC-14 to UC-20)

Actors and terms are in [README.md](README.md).

**UC-14 Create a Template.** Steps: On Templates, type a name in the create card and drag it into the list.
Expected: It shows in the Templates list and opens as a root with no children. The create card's name is empty again.

**UC-15 Add branches.** Steps: Name the create card and drag it into the root's list, twice. Open the first branch and drag a named create card into its list.
Expected: The root lists its two branches in the order added, and the first branch lists its own. None shows a word count or a done tick.

**UC-16 Edit a node.** Steps: Open a node, rename it, type text into it, and set its word weight to 40. Reload.
Expected: The name, text, and weight are kept, and the same node is in focus. A weight of 0, above 100, or not a number is refused with a message.

**UC-17 Move a node.** Steps: On the root, drag a branch above its sibling, then drag the first branch below the last. Reload.
Expected: The root lists its branches in the new order after each drag, also after the reload.

**UC-18 Delete a node.** Steps: On the root, drag a branch that has children to the bin. Open another branch, drag it by its own handle to the bin, and confirm.
Expected: The first branch leaves the root's list at once, and its children are gone with it. The second asks first, with a confirmation naming it; after confirming, the root is in focus without it.

**UC-19 Delete a Template.** Steps: Drag a Template from the Templates list to the bin and confirm.
Expected: It leaves the list. Stories started from it are unchanged.

**UC-20 Depth limits.** Steps: In a Template, nest branches until one sits at level 5, then try to add a branch under it. In a Story, try to add a node under a leaf at level 6.
Expected: The first add is refused with a message naming the five-level limit, and the second with one naming the six-level limit.
