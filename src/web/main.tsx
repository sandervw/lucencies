import { StrictMode } from "react";
import type { ReactElement } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";

import { pagePathAt, shareLinkTokenAt, treePageAt, withoutTrailingSlash, type PagePath } from "../core/site/index";

import { AchievementsPage } from "./achievements/AchievementsPage";
import { AccountPage, CheckEmailPage, EmailVerifiedPage, ForgotPasswordPage, LoginPage, ResetPasswordPage, SignupPage } from "./account/index";
import { NotFoundPage, drawCutouts } from "./frame/index";
import { HomeScreen } from "./HomeScreen";
import { PrivacyPage } from "./legal/PrivacyPage";
import { TermsPage } from "./legal/TermsPage";
import { ArchivePage, StoriesPage } from "./lists/StoriesPage";
import { TemplatesPage } from "./lists/TemplatesPage";
import { PricingPage } from "./pricing/PricingPage";
import { ReadPage } from "./read/ReadPage";
import { TreeEditorPage } from "./tree-editor/TreeEditorPage";
// Frame's parts, the look every screen shares.
import "./frame/fonts.css";
import "./frame/theme.css";
import "./frame/elements.css";
import "./frame/layout.css";
import "./frame/columns.css";
import "./frame/pages.css";
import "./frame/cards.css";
import "./frame/buttons.css";
import "./frame/fields.css";
import "./frame/modals.css";
import "./frame/navbar.css";
import "./frame/lettering.css";
import "./frame/story-badges.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("index.html has no element with id 'root'");
}

const SCREENS: Readonly<Record<PagePath, () => ReactElement>> = {
  "/": () => <HomeScreen />,
  "/terms": () => <TermsPage />,
  "/privacy": () => <PrivacyPage />,
  "/pricing": () => <PricingPage />,
  "/account": () => <AccountPage />,
  "/achievements": () => <AchievementsPage />,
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

const path = withoutTrailingSlash(window.location.pathname);
const treeId = treePageAt(path)?.treeId;
const readToken = shareLinkTokenAt(path);
const fixedPage = pagePathAt(path);
const listedScreen = fixedPage === undefined ? () => <NotFoundPage /> : SCREENS[fixedPage];
const treeScreen = treeId === undefined ? listedScreen : () => <TreeEditorPage treeId={treeId} />;
const screen = readToken === undefined ? treeScreen : () => <ReadPage token={readToken} />;

drawCutouts();
const app = <StrictMode>{screen()}</StrictMode>;
// Home arrives built by scripts/prerender.mjs; React takes over its HTML.
if (rootElement.hasChildNodes()) hydrateRoot(rootElement, app);
else createRoot(rootElement).render(app);
