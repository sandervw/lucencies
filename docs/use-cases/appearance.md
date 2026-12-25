# Appearance and navigation (UC-53 to UC-56, UC-97)

Actors and terms are in [README.md](README.md).

**UC-53 Theme.** Steps: Switch from the dark theme to the light theme, then reload.
Expected: Every screen uses the light theme, and it is kept after the reload from the first paint.

**UC-54 Phone.** Pre: a phone-width screen. Steps: Open a Story and place two new leaves, the second above the first. Type in the lower leaf, tap its grip, then tap the landing spot above its sibling.
Expected: Nothing is cut off or needs sideways scrolling. The text is saved and the leaf shows in its new place.

**UC-55 Navigation.** Steps: From Stories, open Templates, the Archive, the Account page, and Stories again from the left sidebar.
Expected: Each opens, and the left sidebar marks the current one.

**UC-56 Terms and Privacy.** Actor: Visitor. Steps: Open Terms and Privacy from the landing page's footer. On each, click the heading, move the pointer off the card, and press Page Down.
Expected: Each page opens and names Lucencies. Page Down scrolls the card.

**UC-97 Long text on one screen.** Pre: a wide screen; a Story whose root has a long note and one leaf of long text; a Template with eight branches of long text. Steps: Open the Story and click the "…" under the root's note. Open the leaf. Reload on a taller screen, and scroll the right sidebar to its end. Click the "…" on the first branch's card in the right sidebar, then click its text.
Expected: The page itself never scrolls. The root's note shows 6 lines, then all of it, and the middle column fades out at the bottom of the screen. The leaf's text fills the screen down to its word weight and ends in a "…". After the reload, the right sidebar reaches the bottom of the screen and fades out there; scrolled to its end, its top fades out and its bottom does not. The branch's card shows 2 lines it cannot edit, then all of it; clicking the text opens that branch in its Template.
