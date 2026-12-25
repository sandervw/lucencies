# Try it as a visitor (UC-01 to UC-03, UC-57)

Actors and terms are in [README.md](README.md). The actor here is a Visitor.

**UC-01 Landing page.** Steps: Open the site's home address.
Expected: The page says what Lucencies is, shows a sample Story that can be edited, with four Story badges as small pictures, and offers Sign up, Log in, and Pricing. On a wide screen the page itself never scrolls.

**UC-02 Play with the sample.** Steps: Type in a sample leaf until its word limit is reached, keep typing, delete a word, then tick the leaf done. Reload the page.
Expected: The leaf's word count and its parents' counts rise while typing. At the limit, new words are refused and deleting still works. The tick changes the visual display of the leaf. After the reload the sample is back to its starting state.

**UC-03 Keeping needs an account.** Steps: Type in the sample, then open the Stories address directly.
Expected: It leads to sign up or log in. Nothing from the sample is stored.

**UC-57 Search engines find the public pages.** Steps: As a search engine, read the robots file, then the sitemap it names, then each listed page, the Stories address, and an address where nothing lives.
Expected: The robots file allows crawling and names the sitemap. The sitemap lists the home, Pricing, Terms, and Privacy pages. Each answers with its own title and names itself as its canonical address. Stories asks not to be indexed. The address where nothing lives answers 404, says Page not found, and asks not to be indexed.
