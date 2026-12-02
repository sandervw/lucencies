# Try it as a visitor (UC-01 to UC-03)

Actors and terms are in [README.md](README.md). The actor here is a Visitor.

**UC-01 Landing page.** Steps: Open the site's home address.
Expected: The page says what Lucencies is, shows a sample Story that can be edited, and offers Sign up, Log in, and Pricing.

**UC-02 Play with the sample.** Steps: Type in a sample leaf until its word limit is reached, keep typing, delete a word, then tick the leaf done. Reload the page.
Expected: The leaf's word count and its parents' counts rise while typing. At the limit, new words are refused and deleting still works. The tick changes the visual display of the leaf. After the reload the sample is back to its starting state.

**UC-03 Keeping needs an account.** Steps: Choose to archive the sample, then open the Stories address directly.
Expected: Both lead to sign up or log in. Nothing from the sample is stored.
