import { StrictMode } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";

import { CheckEmailPage, EmailVerifiedPage, ForgotPasswordPage, LoginPage, ResetPasswordPage, SignupPage } from "./account/index";
import { NotFoundPage } from "./frame/index";
import { LandingPage } from "./landing/LandingPage";
import { ArchivePage, StoriesPage } from "./lists/StoriesPage";
import { TemplatesPage } from "./lists/TemplatesPage";
import { TreeEditorPage } from "./tree-editor/TreeEditorPage";
import "./sparse.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("index.html has no element with id 'root'");
}

const SCREENS: Readonly<Record<string, () => ReactElement>> = {
  "/": () => <LandingPage />,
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

createRoot(rootElement).render(<StrictMode>{screen()}</StrictMode>);
