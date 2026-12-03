import { StrictMode } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";

import { AccountPage, CheckEmailPage, EmailVerifiedPage, ForgotPasswordPage, LoginPage, ResetPasswordPage, SignupPage } from "./account/index";
import { NotFoundPage, drawCutouts } from "./frame/index";
import { LandingIntro, LandingOutro, LandingPage } from "./landing/LandingPage";
import { PrivacyPage } from "./legal/PrivacyPage";
import { TermsPage } from "./legal/TermsPage";
import { ArchivePage, StoriesPage } from "./lists/StoriesPage";
import { TemplatesPage } from "./lists/TemplatesPage";
import { PricingPage } from "./pricing/PricingPage";
import { SampleStory } from "./tree-editor/SampleStory";
import { TreeEditorPage } from "./tree-editor/TreeEditorPage";
import "./fonts/fonts.css";
import "./sparse.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("index.html has no element with id 'root'");
}

const SCREENS: Readonly<Record<string, () => ReactElement>> = {
  "/": () => <LandingPage sample={<SampleStory intro={<LandingIntro />} outro={<LandingOutro />} />} />,
  "/terms": () => <TermsPage />,
  "/privacy": () => <PrivacyPage />,
  "/pricing": () => <PricingPage />,
  "/account": () => <AccountPage />,
  "/signup": () => <SignupPage />,
  "/check-email": () => <CheckEmailPage />,
  "/email-verified": () => <EmailVerifiedPage />,
  "/login": () => <LoginPage />,
  "/forgot-password": () => <ForgotPasswordPage />,
  "/reset-password": () => <ResetPasswordPage />,
  "/stories": () => <StoriesPage />,
  "/archive": () => <ArchivePage />,
  "/templates": () => <TemplatesPage />,
};

const path = window.location.pathname.replace(/(.)\/$/, "$1");
const treeId = /^\/(?:templates|stories)\/([^/]+)$/.exec(path)?.[1];
const listedScreen = SCREENS[path] ?? (() => <NotFoundPage />);
const screen = treeId === undefined ? listedScreen : () => <TreeEditorPage treeId={treeId} />;

drawCutouts();
createRoot(rootElement).render(<StrictMode>{screen()}</StrictMode>);
