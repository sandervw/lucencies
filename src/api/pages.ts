// The web app's pages, and what search engines learn about each.

import {
  ENDED_LINK_TITLE,
  NOT_FOUND_TITLE,
  PRICING_PROMISE,
  pagePathAt, treePageAt, withoutTrailingSlash, type PagePath, type TreeListPath } from "../core/site/index";

const SITE = "Lucencies";
const SITE_DESCRIPTION = "Write fiction inside a structure, each leaf under a hard word limit.";

type Page = Readonly<{ title: string; description: string; listed: boolean }>;

const listedPage = (title: string, description: string): Page => ({ title, description, listed: true });
const unlistedPage = (title: string): Page => ({ title: `${title} · ${SITE}`, description: SITE_DESCRIPTION, listed: false });

// Listed pages go in the sitemap; others ask not to be indexed.
const PAGES: Readonly<Record<PagePath, Page>> = {
  "/": listedPage(SITE, SITE_DESCRIPTION),
  "/pricing": listedPage(`Pricing · ${SITE}`, PRICING_PROMISE),
  "/terms": listedPage(`Terms · ${SITE}`, "The terms for using Lucencies."),
  "/privacy": listedPage(`Privacy · ${SITE}`, "What Lucencies stores about you, and why."),
  "/signup": unlistedPage("Sign up"),
  "/login": unlistedPage("Log in"),
  "/check-email": unlistedPage("Check your email"),
  "/email-verified": unlistedPage("Email verified"),
  "/forgot-password": unlistedPage("Forgot password"),
  "/reset-password": unlistedPage("Reset password"),
  "/account": unlistedPage("Account"),
  "/achievements": unlistedPage("Achievements"),
  "/stories": unlistedPage("Stories"),
  "/archive": unlistedPage("Archive"),
  "/templates": unlistedPage("Templates"),
};

const TREE_PAGES: Readonly<Record<TreeListPath, Page>> = {
  "/stories": unlistedPage("Story"),
  "/templates": unlistedPage("Template"),
};
const NOT_FOUND_PAGE = unlistedPage(NOT_FOUND_TITLE);
const SHARED_PAGE = unlistedPage("Shared page");
const ENDED_SHARED_PAGE = unlistedPage(ENDED_LINK_TITLE);

// The page at a path, which has no trailing slash.
function pageAt(path: string): Page | undefined {
  const tree = treePageAt(path);
  if (tree !== undefined) return TREE_PAGES[tree.list];
  const fixed = pagePathAt(path);
  return fixed === undefined ? undefined : PAGES[fixed];
}

// Head tags naming the page's address, or asking not to be indexed.
function headTags(page: Page, address: string): string {
  if (!page.listed) return `<meta name="robots" content="noindex">`;
  return [
    `<link rel="canonical" href="${address}">`,
    `<meta property="og:url" content="${address}">`,
    `<meta property="og:title" content="${page.title}">`,
    `<meta property="og:description" content="${page.description}">`,
  ].join("");
}

// The app's HTML, retitled; only home keeps its built content.
function describe(shell: Response, page: Page, address: URL, status: number): Response {
  const headers = new Headers(shell.headers);
  // Every page's HTML differs, so the shell's validator would mislead.
  headers.delete("ETag");
  const isHome = address.pathname === "/";
  return new HTMLRewriter()
    .on("title", { element: (title) => void title.setInnerContent(page.title) })
    .on('meta[name="description"]', { element: (meta) => void meta.setAttribute("content", page.description) })
    .on("head", { element: (head) => void head.append(headTags(page, address.href), { html: true }) })
    .on("#root", {
      element: (root) => {
        if (!isHome) root.setInnerContent("");
      },
    })
    .transform(new Response(shell.body, { status, headers }));
}

/** A page, a public file, or Not Found with a 404. */
export async function servePage(assets: Fetcher, request: Request): Promise<Response> {
  const url = new URL(request.url);
  // Joined, never resolved: a path like "//other.host" stays a path.
  const address = new URL(`${url.origin}${withoutTrailingSlash(url.pathname)}`);
  const page = pageAt(address.pathname);
  const shell = () => assets.fetch(new URL("/", url));
  if (page !== undefined) return describe(await shell(), page, address, 200);
  const file = await assets.fetch(request);
  if (file.status !== 404) return file;
  return describe(await shell(), NOT_FOUND_PAGE, address, 404);
}

/** A Share link's page, or 404 for a dead link. */
export async function serveSharedPage(assets: Fetcher, request: Request, link: "live" | "dead"): Promise<Response> {
  const url = new URL(request.url);
  const shell = await assets.fetch(new URL("/", url));
  const isLive = link === "live";
  const page = isLive ? SHARED_PAGE : ENDED_SHARED_PAGE;
  return describe(shell, page, new URL(`${url.origin}${url.pathname}`), isLive ? 200 : 404);
}

/** The sitemap: every listed page's address. */
export function sitemap(origin: string): Response {
  const entries = Object.entries(PAGES)
    .filter(([, page]) => page.listed)
    .map(([path]) => `<url><loc>${origin}${path}</loc></url>`);
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
