// The Writer's Trees, held once for search and the lists.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { describeProblem, listTrees, type ListName } from "../api-client/index";
import type { TreeSummary } from "../../core/trees/index";

type TreeLists = Readonly<Record<ListName, readonly TreeSummary[]>>;

/** The Writer's Trees by list, and how to fetch them again. */
export interface WriterTrees {
  /** Undefined until the first load answers. */
  readonly lists: TreeLists | undefined;
  /** Why the newest load failed, if it did. */
  readonly problem: string | undefined;
  /** Fetch every list again, after a change to any Tree. */
  readonly reload: () => void;
}

// A Visitor has no Trees.
const Trees = createContext<WriterTrees>({ lists: undefined, problem: undefined, reload: () => undefined });

async function loadLists(): Promise<TreeLists> {
  const [templates, stories, archive] = await Promise.all([listTrees("templates"), listTrees("stories"), listTrees("archive")]);
  return { templates, stories, archive };
}

interface WriterTreesProviderProps {
  /** Whether a Writer is signed in; a Visitor loads nothing. */
  readonly isWriter: boolean;
  readonly children: ReactNode;
}

/** Loads a Writer's Trees for every screen under it. */
export const WriterTreesProvider = ({ isWriter, children }: WriterTreesProviderProps) => {
  const [lists, setLists] = useState<TreeLists>();
  const [problem, setProblem] = useState<string>();
  const reload = useCallback(() => {
    loadLists().then(
      (loaded) => {
        setLists(loaded);
        setProblem(undefined);
      },
      (error: unknown) => {
        // A screen without a list shows no problem; the console does.
        console.error("Couldn't load the Writer's Trees", error);
        setProblem(describeProblem(error, "Couldn't load this list. Reload the page."));
      },
    );
  }, []);
  useEffect(() => {
    if (isWriter) reload();
  }, [isWriter, reload]);
  const trees = useMemo(() => ({ lists, problem, reload }), [lists, problem, reload]);
  return <Trees value={trees}>{children}</Trees>;
};

/** The Writer's Trees, from the frame around this screen. */
export const useWriterTrees = (): WriterTrees => useContext(Trees);
