# Export and import (UC-37 to UC-43)

Actors and terms are in [README.md](README.md).

**UC-37 Export a Story with headings.** Pre: a Story with branches and leaves that hold text. Steps: Export the Story and choose "with headings".
Expected: A Markdown file downloads, named after the Story. Each node's name is a heading at its level, followed by its text, in tree order.

**UC-38 Export a Story as text only.** Steps: Export the same Story and choose "text only".
Expected: A Markdown file downloads holding only the leaves' text, in tree order, with no headings.

**UC-39 Import a Story.** Steps: On Stories, import the file from UC-37.
Expected: A new Story shows with the same names, nesting, order, and text as the exported one.

**UC-40 Import plain text.** Steps: Import a Markdown file that has no headings.
Expected: A new Story shows, named after the file, with one leaf holding the file's text.

**UC-41 Export a Template.** Steps: Export a Template.
Expected: A JSON file downloads, named after the Template.

**UC-42 Import a Template.** Steps: On Templates, import the file from UC-41.
Expected: A new Template shows with the same names, nesting, order, text, and weights.

**UC-43 Refuse a bad file.** Steps: Import a text file that is not JSON as a Template, then a JSON file whose tree is six levels deep.
Expected: Each is refused with a message that says what is wrong. No Template is created.
