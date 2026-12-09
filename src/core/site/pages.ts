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

/** The address a signed-in Writer lands on. */
export const WRITER_HOME_PATH: PagePath = "/stories";

/** The lists whose Trees each have a page. */
export const TREE_LIST_PATHS = ["/stories", "/templates"] as const satisfies readonly PagePath[];

/** The address of a list whose Trees each have a page. */
export type TreeListPath = (typeof TREE_LIST_PATHS)[number];

/** One Tree's page: the list it is under, and its ID. */
export type TreePage = Readonly<{ list: TreeListPath; treeId: string }>;

/** The address of one Tree's page. */
export const treePagePath = ({ list, treeId }: TreePage): string => `${list}/${treeId}`;

const TREE_PAGE = new RegExp(`^(${TREE_LIST_PATHS.join("|")})/([^/]+)$`);

/** The Tree page a path names; undefined for any other path. */
export function treePageAt(path: string): TreePage | undefined {
  const [, listPath, treeId] = TREE_PAGE.exec(path) ?? [];
  const list = TREE_LIST_PATHS.find((known) => known === listPath);
  return list === undefined || treeId === undefined ? undefined : { list, treeId };
}
