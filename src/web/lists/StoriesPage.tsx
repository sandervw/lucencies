import { useEffect, useState } from "react";

import { listTrees } from "../api-client/index";
import { WriterPage, type Shelved } from "../frame/index";

import { ImportButton, ListScreen, useTreeList } from "./TreeList";

// The Writer's Templates; one dropped on Stories starts a Story.
const useTemplateShelf = (): readonly Shelved[] => {
  const [shelf, setShelf] = useState<readonly Shelved[]>([]);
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
      side={
        <a className="link list-item" href="/archive">
          Archive
        </a>
      }
      shelf={useTemplateShelf()}
    />
  );
};

const ArchiveList = () => (
  <ListScreen
    title="Archive"
    list={useTreeList("archive")}
    kind="story"
    side={
      <a className="link list-item" href="/stories">
        Stories
      </a>
    }
    shelf={[]}
  />
);

/** The Stories list: create, start from a Template, import, delete. */
export const StoriesPage = () => (
  <WriterPage>
    <StoriesList />
  </WriterPage>
);

/** The Archive: the Stories a Writer archived. */
export const ArchivePage = () => (
  <WriterPage>
    <ArchiveList />
  </WriterPage>
);
