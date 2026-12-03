# Accounts (UC-04 to UC-13)

Actors and terms are in [README.md](README.md).

**UC-04 Sign up with email.** Actor: Visitor. Steps: Enter email and password, pass the bot check, submit.
Expected: A "Check your email" page/overlay shows with a resend link. A verification email arrives.

**UC-05 Verify email.** Steps: Open the verification link.
Expected: The email shows as verified.

**UC-06 Log in.** Pre: verified account. Steps: Enter email and password, then open the home address.
Expected: The Writer lands in Stories both times, with no Sign up button, and the landing page never shows.

**UC-07 Wrong password.** Steps: Log in with a wrong password, and again with an email that has no account.
Expected: An error shows. The wording is the same for both cases.

**UC-08 Log out.** Steps: Log out, then open the Stories address.
Expected: The Writer is sent to log in.

**UC-09 Forgot password.** Steps: Choose "forgot password", enter the email, pass the bot check, open the emailed link, set a new password, log in.
Expected: The new password works. The old one does not.

**UC-10 Continue with Google.** Pre: production site. Steps: Choose "Continue with Google" on log in or sign up, pick an account, and approve.
Expected: The Writer lands in Stories, signed in. First use creates the account with a verified email. If a verified password account has the same email, the Writer is in that same account.

**UC-11 Too many attempts.** Steps: Submit a wrong login many times quickly.
Expected: Further attempts are refused with a "try again later" message.

**UC-12 No Google on previews.** Pre: a pull request preview. Steps: Open log in and sign up.
Expected: No "Continue with Google" button shows. Email and password still work.

**UC-13 Another writer's address.** Pre: two accounts, one with a Story. Steps: As the second Writer, open the address of the first Writer's Story.
Expected: A "not found" page shows. Nothing of the Story is visible.
