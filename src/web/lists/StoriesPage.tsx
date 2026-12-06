import { useEffect, useState } from "react";

import { listTrees } from "../api-client/index";
import type { TemplateNode } from "../../core/trees/index";
import { WriterPage } from "../frame/index";

import { ImportButton } from "./ImportButton";
import { ListScreen } from "./ListScreen";
import { useTreeList } from "./use-tree-list";

// The Writer's Templates; one dropped on Stories starts a Story.
const useTemplateShelf = (): readonly TemplateNode[] => {
  const [shelf, setShelf] = useState<readonly TemplateNode[]>([]);
  useEffect(() => {
    // Without the shelf the list still works; the console says why.
    listTrees("templates").then(
      (templates) => setShelf(templates.map(({ id, rootId, name, text }) => ({ templateId: id, nodeId: rootId, name, text }))),
      (error: unknown) => console.error("Couldn't load the Templates to start from", error),
    );
  }, []);
  return shelf;
};

const StoriesList = () => {
  const list = useTreeList("stories");
  return (
    <ListScreen
      title="Stories"
      list={list}
      kind="story"
      tools={
        <div className="display-flex">
          <ImportButton kind="story" list={list} />
        </div>
      }
      archiveMove="archive"
      shelf={useTemplateShelf()}
    />
  );
};

const ArchiveList = () => (
  <ListScreen title="Archive" list={useTreeList("archive")} kind="story" archiveMove="restore" shelf={[]} />
);

/** The Stories list: create, start from a Template, import, archive, delete. */
export const StoriesPage = () => (
  <WriterPage>
    <StoriesList />
  </WriterPage>
);

/** The Archive: the Stories a Writer archived, to restore or delete. */
export const ArchivePage = () => (
  <WriterPage>
    <ArchiveList />
  </WriterPage>
);
