// One list of the Writer's Trees, its problem line, and its changes.

import { useState } from "react";

import { createTree, describeProblem, type ListName } from "../api-client/index";
import type { NewTree, TreeSummary } from "../../core/trees/index";
import { useNotices, useWriterTrees } from "../frame/index";

/** One list of Trees, its problem line, and its changes. */
export interface TreeList {
  readonly trees: readonly TreeSummary[] | undefined;
  readonly problem: string | undefined;
  readonly showProblem: (problem: string | undefined) => void;
  readonly reload: () => void;
  /** Create a Tree; `failure` is the problem line if it fails. */
  readonly create: (start: NewTree, failure: string) => Promise<void>;
}

/** One list of the Writer's Trees, from the frame's copy. */
export const useTreeList = (list: ListName): TreeList => {
  const { lists, problem: loadProblem, reload } = useWriterTrees();
  const [problem, showProblem] = useState<string>();
  const { refresh } = useNotices();
  const create = async (start: NewTree, failure: string) => {
    try {
      await createTree(start);
      showProblem(undefined);
      // A new Tree may earn an achievement.
      refresh();
    } catch (error) {
      showProblem(describeProblem(error, failure));
    }
    reload();
  };
  return { trees: lists?.[list], problem: problem ?? loadProblem, showProblem, reload, create };
};
