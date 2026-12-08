// Architecture rules from docs/architecture.md sections 1 and 6.

const CONTEXTS = ["trees", "accounts", "achievements"];
const SHELLS = ["api", "db", "web"];
const WEB_SCREENS = ["landing", "lists", "tree-editor", "account", "achievements", "pricing", "legal", "read"];
const WEB_SUPPORT = ["api-client", "frame"];
const WEB_FOLDERS = [...WEB_SCREENS, ...WEB_SUPPORT];
const GRAB_BAG_NAMES = ["utils", "helpers", "manager", "data", "common", "shared", "misc"];

// Edges the architecture allows between peers.
const ALLOWED_SHELL_EDGES = { api: ["db"] };
const ALLOWED_WEB_EDGES = {
  ...Object.fromEntries(WEB_SCREENS.map((screen) => [screen, WEB_SUPPORT])),
  frame: ["api-client"],
};

const contextPattern = CONTEXTS.join("|");
const webFolderPattern = WEB_FOLDERS.join("|");

// One rule per member, forbidding edges to peers except allowed ones.
const forbidPeerEdges = ({ name, comment, folderOf, members, allowedEdges }) =>
  members.map((member) => {
    const allowed = allowedEdges[member] ?? [];
    const forbiddenPeers = members.filter((peer) => peer !== member && !allowed.includes(peer));
    return {
      name,
      severity: "error",
      comment,
      from: { path: `^${folderOf(member)}` },
      to: { path: `^(${forbiddenPeers.map(folderOf).join("|")})` },
    };
  });

// A name rule needs three entries: file with imports, imported file, orphan.
const forbidModulesNamed = ({ name, comment, pattern }) => [
  { name, severity: "error", comment, from: { path: pattern }, to: {} },
  { name, severity: "error", comment, from: {}, to: { path: pattern, pathNot: "(^|/)node_modules/" } },
  { name, severity: "error", comment, from: { orphan: true, path: pattern }, to: {} },
];

/** The import rules that `npm run check:architecture` enforces. */
module.exports = {
  forbidden: [
    {
      name: "core-imports-only-core-and-zod",
      severity: "error",
      comment: "Core imports core and zod only: no node: built-ins, no other package.",
      from: { path: "^src/core/" },
      to: { pathNot: ["^src/core/", "(^|/)node_modules/zod/", "^zod(/|$)"] },
    },
    ...forbidPeerEdges({
      name: "contexts-never-import-each-other",
      comment: "No context imports another; a shell calls them in turn.",
      folderOf: (context) => `src/core/${context}/`,
      members: CONTEXTS,
      allowedEdges: {},
    }),
    ...CONTEXTS.map((context) => ({
      name: "outsiders-use-the-door",
      severity: "error",
      comment: `Code outside ${context} imports only src/core/${context}/index.ts.`,
      from: { pathNot: `^src/core/${context}/` },
      to: { path: `^src/core/${context}/`, pathNot: `^src/core/${context}/index\\.ts$` },
    })),
    ...forbidModulesNamed({
      name: "no-core-root-files",
      comment: "Core holds context folders only; a new context updates docs/architecture.md.",
      pattern: `^src/core/(?!(${contextPattern})/)`,
    }),
    ...forbidPeerEdges({
      name: "shell-edges",
      comment: "Shells import each other only as api to db.",
      folderOf: (shell) => `src/${shell}/`,
      members: SHELLS,
      allowedEdges: ALLOWED_SHELL_EDGES,
    }),
    {
      name: "db-imports-core-types-only",
      severity: "error",
      comment: "The schema imports core types only, never core code.",
      from: { path: "^src/db/" },
      to: { path: "^src/core/", dependencyTypesNot: ["type-only"] },
    },
    ...forbidPeerEdges({
      name: "web-folders-are-closed",
      comment: "A screen imports only itself, api-client, frame, and core; frame uses api-client.",
      folderOf: (folder) => `src/web/${folder}/`,
      members: WEB_FOLDERS,
      allowedEdges: ALLOWED_WEB_EDGES,
    }),
    ...forbidModulesNamed({
      name: "no-web-root-files",
      comment: "Web holds main.tsx and named folders only.",
      pattern: `^src/web/(?!(${webFolderPattern})/|main\\.tsx$)`,
    }),
    {
      name: "no-orphan-stylesheets",
      severity: "error",
      comment: "A component that renders a stylesheet's classes imports it.",
      from: { orphan: true, path: "^src/web/.+\\.css$" },
      to: {},
    },
    ...forbidModulesNamed({
      name: "no-grab-bag-names",
      comment: "Name a file or folder for what it does, using the glossary.",
      pattern: `(^|/)(${GRAB_BAG_NAMES.join("|")})(\\.|/|$)`,
    }),
    {
      name: "no-circular",
      severity: "error",
      comment: "No import cycles, type-only imports included.",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    extraExtensionsToScan: [".css"],
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      mainFields: ["module", "main", "types", "typings"],
    },
  },
};
