import { CONTACT_EMAIL, LegalPage, MINIMUM_AGE, OPERATOR } from "./LegalPage";

/** Privacy Policy. */
export const PrivacyPage = () => (
  <LegalPage heading="Privacy Policy">
    <p>
      This policy explains what Lucencies collects, why, and what you can do about it. {OPERATOR} runs the service and
      controls your data. Reach us at {CONTACT_EMAIL}.
    </p>

    <h2 className="page-title">The short version</h2>
    <ul>
      <li>We collect only what we need to run your account and store your writing.</li>
      <li>We do not sell your data, show ads, or use tracking or analytics cookies.</li>
      <li>The sample Story on the home page runs in your browser. Nothing you type there is sent or stored.</li>
      <li>Nobody else sees your writing unless you publish a Story or share a Template at a Share link.</li>
    </ul>

    <h2 className="page-title">What we collect</h2>
    <ul>
      <li>
        <strong>Visitors:</strong> the sample Story works without an account and saves nothing, on our servers or in
        your browser. Our servers see your IP address and browser details, as every website does.
      </li>
      <li>
        <strong>Account:</strong> your email, a hashed password (never the password itself), and whether your
        email is verified. With Google sign-in, Google gives us your email, name, profile picture, and whether Google
        verified the email.
      </li>
      <li>
        <strong>Your writing:</strong> your Templates and Stories: their names, text, word limits, word weights, and
        done ticks.
      </li>
      <li>
        <strong>Sharing:</strong> your Pen name, the Share links you make, and a copy of each Story as you published
        it. Anyone who has a Share link sees that Story or Template and your Pen name. They do not see your email, and
        opening a link needs no account.
      </li>
      <li>
        <strong>Achievements:</strong> while you write in a Story we count your Writing time and Typed words, never
        what you typed. We keep those counts for you and for each Story, the days, months, and hours of your own day you
        wrote in, how many Stories and Templates you made, published, and shared, and each achievement you earned and
        when.
      </li>
      <li>
        <strong>Likes and reading:</strong> the Share links you liked, and for each published Story you read while
        signed in, how far you got and for how long. A Story&rsquo;s Writer sees how many likes it has, never who liked
        or read it.
      </li>
      <li>
        <strong>Plan:</strong> your plan, its billing period and status, and the Stripe IDs linking your account to it. Stripe handles your card details; we never
        see or store them.
      </li>
      <li>
        <strong>Logs and errors:</strong> server logs and error reports, which can include your IP address, browser,
        the page you were on, and what went wrong.
      </li>
    </ul>

    <h2 className="page-title">Why we use it</h2>
    <ul>
      <li>To run your account and store your writing (our contract with you).</li>
      <li>To take payment and keep billing records (contract and legal duty).</li>
      <li>To send account email: verification, password reset, and security notices (contract).</li>
      <li>To stop abuse, spam, and bots, and to fix bugs (our legitimate interest in a safe, working service).</li>
    </ul>
    <p>We do not send marketing email.</p>

    <h2 className="page-title">Who helps us</h2>
    <p>These providers process data for us, only to run Lucencies:</p>
    <ul>
      <li>Cloudflare: hosting, database, bot checks (Turnstile), and server logs.</li>
      <li>Stripe: payments, tax, and billing, as the seller of record for the Paid plan (Managed Payments).</li>
      <li>Resend: sending account email.</li>
      <li>Google: sign-in, if you choose it.</li>
    </ul>
    <p>
      Some of these providers work outside your country, including in the United States. Where the law requires, they
      are covered by safeguards such as the EU Standard Contractual Clauses.
    </p>

    <h2 className="page-title">Cookies and local storage</h2>
    <p>
      We set cookies only to keep you signed in. Your browser&rsquo;s local storage remembers your light or dark choice,
      and the place you reached in each published Story you read. That stored place is never sent to us; while you
      are signed in, how far you read is sent on its own to count your Reading time.
      The bot check and Stripe&rsquo;s checkout page may set their own cookies needed to work. There are no ad or
      analytics cookies.
    </p>

    <h2 className="page-title">How long we keep it</h2>
    <ul>
      <li>Account data and your writing: until you delete them or your account.</li>
      <li>A published Story&rsquo;s copy: until you unpublish it, or delete the Story or your account.</li>
      <li>
        Achievements, likes, and reading records: until you delete your account. A Story&rsquo;s own counts go with the
        Story, and a like goes when its Share link ends.
      </li>
      <li>Deleted data can stay in database backups for up to 30 days.</li>
      <li>Billing records: as long as tax law requires.</li>
      <li>Logs and error reports: 90 days.</li>
    </ul>

    <h2 className="page-title">Your rights</h2>
    <p>
      You can export your Templates and Stories at any time, for free. You can delete your account, and everything you
      own in it, from your Account page. You can also ask us to see, correct, export, or delete your data, or object to
      how we use it, by emailing {CONTACT_EMAIL}. You can complain to your local data protection authority.
    </p>

    <h2 className="page-title">Children</h2>
    <p>Lucencies is not for children under {MINIMUM_AGE}. If you think a child has given us data, email us and we will delete it.</p>

    <h2 className="page-title">Changes</h2>
    <p>
      If we change this policy in a way that matters, we will email account holders before the change takes effect and
      update the date above.
    </p>

    <h2 className="page-title">Contact</h2>
    <p>Privacy questions: {CONTACT_EMAIL}.</p>
  </LegalPage>
);
