import { StrictMode } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";

import { LandingPage } from "./landing/LandingPage";
import { NotFoundPage } from "./landing/NotFoundPage";
import "./sparse.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("index.html has no element with id 'root'");
}

const SCREENS: Readonly<Record<string, () => ReactElement>> = {
  "/": () => <LandingPage />,
};

const path = window.location.pathname.replace(/(.)\/$/, "$1");
const screen = SCREENS[path] ?? (() => <NotFoundPage />);

createRoot(rootElement).render(<StrictMode>{screen()}</StrictMode>);
