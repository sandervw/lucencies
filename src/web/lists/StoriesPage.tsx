import type { TemplateNode } from "../../core/trees/index";
import { WriterPage, useWriterTrees } from "../frame/index";

import { ImportButton } from "./ImportButton";
import { ListScreen } from "./ListScreen";
import { useTreeList } from "./use-tree-list";

// The Writer's Templates; one dropped on Stories starts a Story.
const useTemplateShelf = (): readonly TemplateNode[] => {
  const templates = useWriterTrees().lists?.templates ?? [];
  return templates.map(({ id, rootId, name, text }) => ({ templateId: id, nodeId: rootId, name, text }));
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
