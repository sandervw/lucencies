import { WriterPage } from "../frame/index";

import { ImportButton, ListScreen, useTreeList } from "./TreeList";

const TemplatesList = () => {
  const list = useTreeList("templates");
  return (
    <ListScreen
      title="Templates"
      list={list}
      kind="template"
      tools={
        <div className="display-flex">
          <ImportButton kind="template" list={list} />
        </div>
      }
      side={
        <a className="link list-item" href="/stories">
          Stories
        </a>
      }
      shelf={[]}
    />
  );
};

/** The Templates list: create, import, delete. */
export const TemplatesPage = () => (
  <WriterPage>
    <TemplatesList />
  </WriterPage>
);
