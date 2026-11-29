import { sendEdit } from "../api-client/index";
import type { TreeSummary } from "../../core/trees/index";
import { WriterPage } from "../frame/index";

import { DeleteButton, DropZone, ImportButton, ListScreen, NewTreeForm, useTreeList, type TreeList } from "./TreeList";

const archive = (list: TreeList, story: TreeSummary) =>
  list.takeOff(story, () => sendEdit(story.id, { type: "archive" }), "Couldn't archive the Story. Try again.");

const restore = (list: TreeList, story: TreeSummary) =>
  list.takeOff(story, () => sendEdit(story.id, { type: "restore" }), "Couldn't restore the Story. Try again.");

const StoriesList = () => {
  const list = useTreeList("stories");
  return (
    <ListScreen
      title="Stories"
      list={list}
      tools={
        <>
          <NewTreeForm kind="story" list={list} />
          <div className="display-flex">
            <ImportButton kind="story" list={list} />
          </div>
        </>
      }
      side={
        <DropZone>
          <a className="link" href="/archive">
            Archive
          </a>
          <p className="card-description">Drag a Story here to archive it.</p>
        </DropZone>
      }
      onDrop={(story) => void archive(list, story)}
      actionsFor={(story) => (
        <>
          <button className="btn" type="button" onClick={() => void archive(list, story)}>
            Archive
          </button>
          <DeleteButton tree={story} list={list} />
        </>
      )}
    />
  );
};

const ArchiveList = () => {
  const list = useTreeList("archive");
  return (
    <ListScreen
      title="Archive"
      list={list}
      side={
        <a className="link list-item" href="/stories">
          Stories
        </a>
      }
      actionsFor={(story) => (
        <>
          <button className="btn" type="button" onClick={() => void restore(list, story)}>
            Restore
          </button>
          <DeleteButton tree={story} list={list} />
        </>
      )}
    />
  );
};

/** The Stories list: create, import, search, archive, delete. */
export const StoriesPage = () => (
  <WriterPage>
    <StoriesList />
  </WriterPage>
);

/** The Archive: search archived Stories, restore, delete. */
export const ArchivePage = () => (
  <WriterPage>
    <ArchiveList />
  </WriterPage>
);
