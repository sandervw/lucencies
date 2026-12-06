// One list of the Writer's Trees, its problem line, and reload.

import { useCallback, useEffect, useState } from "react";

import { describeProblem, listTrees, type ListName } from "../api-client/index";
import type { TreeSummary } from "../../core/trees/index";

/** One list of Trees, its problem line, and its changes. */
export interface TreeList {
  readonly trees: readonly TreeSummary[] | undefined;
  readonly problem: string | undefined;
  readonly showProblem: (problem: string | undefined) => void;
  readonly reload: () => void;
}

/** Load one list of the Writer's Trees. */
export const useTreeList = (list: ListName): TreeList => {
  const [trees, setTrees] = useState<readonly TreeSummary[]>();
  const [problem, showProblem] = useState<string>();
  const reload = useCallback(() => {
    listTrees(list).then(setTrees, (error: unknown) =>
      showProblem(describeProblem(error, "Couldn't load this list. Reload the page.")),
    );
  }, [list]);
  useEffect(reload, [reload]);
  return { trees, problem, showProblem, reload };
};
