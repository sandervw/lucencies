# Sharing (UC-58 to UC-71)

Actors and terms are in [README.md](README.md). "Anyone with the link" is a browser with no session.

**UC-58 Set a Pen name.** Pre: a new Writer. Steps: Read the header. On the Account page, save an empty Pen name, then one of 41 characters, then a short one. Reload the page.
Expected: The empty and the long name are refused, each with a message. The short one is saved and shows in its field after the reload. The header greets no one before it, and reads "Welcome," and the Pen name after the reload.

**UC-59 Publishing needs a Pen name.** Pre: no Pen name. Steps: Open a Story and choose Publish. Open a Template and choose Share.
Expected: Each time a dialog asks for a Pen name first and links to the Account page. No Share link is made.

**UC-60 Publish a Story.** Pre: a Pen name; a Story with a word limit, a branch with a note, and two leaves with text, one ticked done. Steps: Choose Publish, read the dialog, and confirm. As anyone with the link, open the Share link.
Expected: The dialog names the Pen name, says "You keep all rights to your work.", and counts the Share links used. After confirming it shows the Share link and a Copy link button, and the sidebar button reads Published. The Share link's page shows the Story's name, "by" the Pen name, and each leaf's text under the branch and leaf names. It shows no note, word limit, word count, done tick, or email.

**UC-61 Publish without headings.** Pre: a published Story with two nodes under its root. Steps: Untick "Show names as headings" in the Story's Publish dialog. As anyone with the link, open the Share link and open Contents.
Expected: The page shows the leaves' text with no branch or leaf name. Contents lists Part 1 and Part 2.

**UC-62 Republish a changed Story.** Pre: a published Story. Steps: Change a leaf's text. Open the Share link. Open the Story's Publish dialog, choose Republish, and open the Share link again.
Expected: Before Republish the link shows the old text, the sidebar button reads "Published, changed", and the dialog says "Changed since published." After Republish the same link shows the new text.

**UC-63 Unpublish a Story.** Pre: a published Story. Steps: Choose Unpublish. Open the old Share link. Publish the Story again.
Expected: The old link says "This link is no longer shared" and shows nothing of the Story. Publishing again gives a different link.

**UC-64 Read a long Story.** Pre: a published Story with six branches, each longer than a screen. Steps: As anyone with the link, open the Share link, scroll to the fourth branch, and reload. Open Contents, choose the last branch, then close Contents.
Expected: The top bar stays in view while the page scrolls, and its percentage rises. After the reload the page opens in the fourth branch. Contents names each branch and marks the one in view; choosing the last branch brings its heading under the top bar. At the Story's end the percentage is 100%.

**UC-65 Share a Template.** Pre: a Pen name; a Template with a note on its root and two branches with notes and word weights. Steps: Choose Share and confirm. As anyone with the link, open the Share link. Change a branch's note in the Template, and reload the Share link.
Expected: The Share link's page shows the Template's name, "A Template by" the Pen name, the root's note, and every branch with its note and word weight. It offers "Sign up to copy". After the change the reloaded page shows the new note.

**UC-66 Copy a shared Template.** Pre: a shared Template; a second Writer. Steps: As the second Writer, open the Share link, choose "Copy to my Templates", and open the copy. Rename a branch in the copy. As the first Writer, open the Template.
Expected: The copy is in the second Writer's Templates with the same branches, notes, and word weights. The first Writer's Template is unchanged.

**UC-67 Stop sharing a Template.** Pre: UC-66 done. Steps: As the first Writer, choose Stop sharing. Open the old Share link. As the second Writer, open Templates.
Expected: The old link says "This link is no longer shared". The second Writer still has their copy.

**UC-68 The Share link cap.** Pre: a Pen name and three Share links. Steps: Choose Publish on a fourth Story.
Expected: A "No Share links left" dialog names the three shared Stories and Templates, and offers the Account page and Upgrade. No Share link is made.

**UC-69 Share links on the Account page.** Pre: a published Story and a shared Template. Steps: Open the Account page. Choose Unpublish beside the Story. Open the Story's old Share link.
Expected: The page says "2 of 3 Share links used." and lists both, each linking to its Share link and showing its kind and date. After Unpublish the list holds only the Template and the old link says "This link is no longer shared".

**UC-70 Archive keeps a Share link; delete ends it.** Pre: two published Stories. Steps: Archive the first and open its Share link. Delete the second and open its Share link.
Expected: The archived Story's link still shows it. The deleted Story's link says "This link is no longer shared".

**UC-71 Shared pages stay out of search.** Pre: a published Story. Steps: As a search engine, read the Share link's page, the sitemap, and a Share link that was never made.
Expected: The Share link's page asks not to be indexed and may not be stored by a cache. The sitemap does not list it. The link that was never made answers 404 and asks not to be indexed.
