// Builds the home page's HTML, so its words show before JavaScript runs.

import { readFile, writeFile } from "node:fs/promises";

import react from "@vitejs/plugin-react";
import { StrictMode, createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

const BUILT_PAGE = "dist/client/index.html";
const EMPTY_ROOT = '<div id="root"></div>';

const vite = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true }, appType: "custom", logLevel: "warn" });
try {
  // The same screen main.tsx shows at "/".
  const landing = await vite.ssrLoadModule("/src/web/landing/LandingPage.tsx");
  const { SampleStory } = await vite.ssrLoadModule("/src/web/tree-editor/SampleStory.tsx");
  const sample = createElement(SampleStory, { intro: createElement(landing.LandingIntro), outro: createElement(landing.LandingOutro) });
  const markup = renderToString(createElement(StrictMode, null, createElement(landing.LandingPage, { sample })));
  const page = await readFile(BUILT_PAGE, "utf8");
  if (!page.includes(EMPTY_ROOT)) throw new Error(`${BUILT_PAGE} has no empty ${EMPTY_ROOT}`);
  await writeFile(BUILT_PAGE, page.replace(EMPTY_ROOT, () => `<div id="root">${markup}</div>`));
} finally {
  await vite.close();
}
