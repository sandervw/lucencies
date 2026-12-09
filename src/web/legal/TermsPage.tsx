import { PAID_PRICE_DOLLARS, formatWords, shareLinkCapFor, wordAllowanceFor } from "../../core/accounts/index";

import { CONTACT_EMAIL, LegalPage, MINIMUM_AGE, OPERATOR } from "./LegalPage";

const FREE_WORDS = formatWords(wordAllowanceFor("free"));
const PAID_WORDS = formatWords(wordAllowanceFor("paid"));
const FREE_SHARE_LINKS = shareLinkCapFor("free");

/** Terms of Service. */
export const TermsPage = () => (
  <LegalPage heading="Terms of Service">
    <p>
      These terms cover your use of Lucencies at lucencies.com, run by {OPERATOR} (&ldquo;we&rdquo;). By using
      Lucencies you agree to them. If you do not agree, please do not use it.
    </p>

    <h2 className="page-title">The service</h2>
    <p>
      Lucencies is a writing tool. You build reusable Templates as trees, start Stories from them, and write each leaf
      under a word limit. We store your Templates and Stories so you can come back to them.
    </p>

    <h2 className="page-title">Accounts</h2>
    <ul>
      <li>You can try the sample Story on the home page without an account. Saving needs one.</li>
      <li>You must be at least {MINIMUM_AGE} years old to create an account.</li>
      <li>Sign up with an email and password, or with Google. Give us a working email address.</li>
      <li>Keep your password safe. You are responsible for what happens under your account.</li>
    </ul>

    <h2 className="page-title">Plans and payment</h2>
    <ul>
      <li>
        The Free plan costs nothing and stores {FREE_WORDS} words. The Paid plan stores {PAID_WORDS} words and costs $
        {PAID_PRICE_DOLLARS.monthly} a month or ${PAID_PRICE_DOLLARS.yearly} a year, plus any tax.
      </li>
      <li>
        Payments run through Stripe&rsquo;s Managed Payments service, which acts as the seller of record and handles
        payment, tax, and receipts. Its terms also apply to your purchase.
      </li>
      <li>Paid plans renew automatically until you cancel. You can cancel anytime from your account.</li>
      <li>When you cancel, you keep the Paid plan until the end of the period you paid for.</li>
      <li>
        There are no refunds beyond what Stripe and consumer law require. Deleting your account ends your plan at once,
        and any remaining paid time is lost.
      </li>
      <li>
        If a plan lapses, your Templates and Stories stay. You cannot add words past the Free plan&rsquo;s{" "}
        {FREE_WORDS} until you are under it.
      </li>
      <li>Export and import are free on every plan. Imported Stories count toward your words.</li>
      <li>We will tell you by email at least 30 days before a price change affects you.</li>
    </ul>

    <h2 className="page-title">Your writing</h2>
    <p>
      You own what you write in Lucencies, and you keep all rights to it. You let us store it, copy it between our
      servers, and show it back to you, only to run the service. We do not sell it or use it to train a model.
    </p>

    <h2 className="page-title">Publishing and sharing</h2>
    <ul>
      <li>
        Nothing you write is shown to anyone else unless you publish a Story or share a Template. Doing so makes a
        Share link, and anyone who has that link can open it without an account.
      </li>
      <li>
        A published Story shows as it was when you published it. A shared Template shows as it is now, notes included,
        and another writer can copy it into their own Templates. Both show the Pen name you chose, never your email.
      </li>
      <li>
        Publishing or sharing lets us show that work to people who have the link, and lets a writer keep a copy of a
        Template they copied. It gives us no other right, and it ends when you unpublish, stop sharing, or delete the
        work or your account. Copies of a Template already made stay with their writers.
      </li>
      <li>We ask search engines not to list Share links, but anyone who has a link can pass it on.</li>
      <li>
        Publish or share only work you have the right to share. If something at a Share link infringes your copyright,
        email {CONTACT_EMAIL} and we will take it down.
      </li>
      <li>The Free plan keeps {FREE_SHARE_LINKS} Share links. On the Paid plan every Story and Template can have one.</li>
    </ul>

    <h2 className="page-title">Fair use</h2>
    <p>Please do not:</p>
    <ul>
      <li>Use Lucencies for spam, or to break the law or anyone&rsquo;s rights.</li>
      <li>Get around plan limits, rate limits, or bot checks, or overload the service.</li>
      <li>Scrape the service, or use it to build a competing product.</li>
      <li>Probe or attack the service&rsquo;s security.</li>
    </ul>

    <h2 className="page-title">Ending your account</h2>
    <p>
      You can delete your account at any time from your Account page. That permanently deletes your Templates and
      Stories, and ends every Share link. We may suspend or close an account that breaks these terms, and we will tell you why unless the law or
      safety stops us.
    </p>

    <h2 className="page-title">Changes and availability</h2>
    <p>
      We may change, pause, or end features, or the whole service. We aim to keep Lucencies running but do not promise
      it will always be available or free of errors. If we change these terms in a way that matters, we will email you
      at least 30 days before the change takes effect.
    </p>

    <h2 className="page-title">No warranty and our liability</h2>
    <p>
      Lucencies is provided &ldquo;as is&rdquo;. Keep your own copies of work that matters; export is always free. As
      far as the law allows, we are not liable for indirect or consequential losses, and our total liability to you is
      limited to what you paid us in the 12 months before the claim. Nothing here limits rights you have under consumer
      law that cannot be waived.
    </p>

    <h2 className="page-title">Governing law</h2>
    <p>These terms are governed by the laws of the country where Lucencies is run, and its courts hear any dispute.</p>

    <h2 className="page-title">Contact</h2>
    <p>Questions about these terms: {CONTACT_EMAIL}.</p>
  </LegalPage>
);
