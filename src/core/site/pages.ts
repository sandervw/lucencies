// The site's pages: every address a browser may open.

/** Every page at a fixed address. */
export const PAGE_PATHS = [
  "/",
  "/pricing",
  "/terms",
  "/privacy",
  "/signup",
  "/login",
  "/check-email",
  "/email-verified",
  "/forgot-password",
  "/reset-password",
  "/account",
  "/achievements",
  "/stories",
  "/archive",
  "/templates",
] as const;

/** The address of one fixed page. */
export type PagePath = (typeof PAGE_PATHS)[number];

/** A path as pages are named: without its trailing slash. */
export const withoutTrailingSlash = (path: string): string => path.replace(/(.)\/$/, "$1");

/** The fixed page at a path; undefined for any other path. */
export const pagePathAt = (path: string): PagePath | undefined => PAGE_PATHS.find((page) => page === path);

/** The page a signed-in Writer lands on. */
export const WRITER_LANDING_PATH: PagePath = "/stories";

/** The list each kind of Tree is on, by the kind's name. */
export const TREE_LIST_PATHS = { story: "/stories", template: "/templates" } as const satisfies Record<string, PagePath>;

/** The address of a list whose Trees each have a page. */
export type TreeListPath = (typeof TREE_LIST_PATHS)[keyof typeof TREE_LIST_PATHS];

/** One Tree's page: the list it is under, and its ID. */
export type TreePage = Readonly<{ list: TreeListPath; treeId: string }>;

/** The address of one Tree's page. */
export const treePagePath = ({ list, treeId }: TreePage): string => `${list}/${treeId}`;

const TREE_LISTS = Object.values(TREE_LIST_PATHS);
const TREE_PAGE = new RegExp(`^(${TREE_LISTS.join("|")})/([^/]+)$`);

/** The Tree page a path names; undefined for any other path. */
export function treePageAt(path: string): TreePage | undefined {
  const [, listPath, treeId] = TREE_PAGE.exec(path) ?? [];
  const list = TREE_LISTS.find((known) => known === listPath);
  return list === undefined || treeId === undefined ? undefined : { list, treeId };
}

// The address part after "#", naming what a page scrolls to.
const anchorOf = (id: string): string => `#${id}`;

const anchoredAt = (address: string): string => address.slice(anchorOf("").length);

/** The address part that puts a Node in focus. */
export const focusAddress = anchorOf;

/** The Node ID a focus address names; empty when it names none. */
export const focusedNodeAt = anchoredAt;

/** The Achievements page, scrolled to one Story badge. */
export const storyBadgePath = (badgeId: string): string => `/achievements${anchorOf(badgeId)}`;

/** The Story badge an Achievements address names; empty when none. */
export const storyBadgeAt = anchoredAt;

/** The heading where nothing lives. */
export const NOT_FOUND_TITLE = "Page not found";

/** What a reader learns where nothing lives. */
export const NOT_FOUND_MESSAGE = "Nothing lives at this address.";

/** The heading of a Share link that has ended. */
export const ENDED_LINK_TITLE = "This link is no longer shared";

/** What the Pricing page promises. */
export const PRICING_PROMISE = "Write for free. Pay only when you store more words.";

const SHARE_LINK_PAGES = "/read";
const SHARE_LINK_PAGE = new RegExp(`^${SHARE_LINK_PAGES}/([^/]+)$`);

/** The address of a Share link's page. */
export const shareLinkPagePath = (token: string): string => `${SHARE_LINK_PAGES}/${token}`;

/** The token of the Share link's page a path names, if any. */
export const shareLinkTokenAt = (path: string): string | undefined => SHARE_LINK_PAGE.exec(path)?.[1];
