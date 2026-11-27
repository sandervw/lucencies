# Plans and billing (UC-44 to UC-50)

Actors and terms are in [README.md](README.md). Payments use Stripe's test mode and test cards on local and preview sites.

**UC-44 Pricing page.** Actor: Visitor. Steps: Open Pricing.
Expected: The free plan shows 25,000 words. The paid plan shows 2,000,000 words at $5 a month or $48 a year. Export and import show as free.

**UC-45 Word total.** Pre: Stories holding words. Steps: Open the Account page.
Expected: It shows the plan, the word total across all Stories including archived ones, and the plan's allowance.

**UC-46 Free allowance wall.** Pre: Stories holding 24,990 words in total, made by import. Steps: Type fifteen words into a leaf that has no word limit.
Expected: Words past the 25,000th are refused. A message names the free allowance and links to Pricing. Export still works.

**UC-47 Allowance on import and Templates.** Pre: the Writer from UC-46 at the allowance. Steps: Import a Story file with 100 words, then start a Story from a Template whose text holds 100 words.
Expected: The import is refused with the allowance message and no Story is created. The Story from the Template is created, and the word total is unchanged.

**UC-48 Upgrade.** Pre: verified Free writer. Steps: Choose the monthly plan on Pricing, pay with a test card, and return to the site.
Expected: The Account page shows the paid plan, monthly billing, and the renewal date. The allowance shows 2,000,000, and the leaf from UC-46 accepts new words.

**UC-49 Upgrade yearly.** Pre: another verified Free writer. Steps: Choose the yearly plan and pay with a test card.
Expected: The Account page shows the paid plan with yearly billing.

**UC-50 Cancel.** Actor: Paid writer. Steps: Open billing from the Account page and cancel the subscription.
Expected: The Account page shows the plan as paid until the period's end date, and that it will not renew.
