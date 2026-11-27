# Account deletion (UC-51, UC-52)

Actors and terms are in [README.md](README.md).

**UC-51 Delete an account.** Steps: On the Account page, choose to delete the account, type the confirmation, and confirm. Then log in with the old email and password.
Expected: The Writer is signed out and sees the landing page. The login is refused.

**UC-52 Delete a paid account.** Actor: Paid writer. Steps: Delete the account as in UC-51.
Expected: The deletion screen says the subscription will be cancelled. After confirming, the account is gone.
