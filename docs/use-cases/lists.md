# Search and archive (UC-33 to UC-36)

Actors and terms are in [README.md](README.md).

**UC-33 Search.** Pre: a Template named "Hero's Journey", a Story named "Hero Notes", and a Template named "Three Acts". Steps: Type "hero" in the top bar's search box, then pick "Hero's Journey". Rename it "Long Road", then type "road".
Expected: The results list "Hero's Journey" and "Hero Notes" and leave out "Three Acts". The pick opens that Template. The second search finds "Long Road" without a reload. Text inside nodes is not searched.

**UC-34 Search the Archive.** Pre: an archived Story. Steps: Type part of its name in the search box and pick it.
Expected: The archived Story shows in the results and opens.

**UC-35 Archive a Story.** Pre: two Stories. Steps: Drag one from the Stories list to the archive area. Open the other and drag its root to the archive area.
Expected: The Stories list shows neither, the second drop opens it, and both show in Archive. The Account page's word total is unchanged.

**UC-36 Restore a Story.** Pre: an archived Story. Steps: Drag it from Archive to the restore area.
Expected: It leaves Archive and shows in Stories with its nodes and text unchanged.
