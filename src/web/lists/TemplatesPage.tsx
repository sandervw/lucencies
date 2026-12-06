import { WriterPage } from "../frame/index";

import { ImportButton } from "./ImportButton";
import { ListScreen } from "./ListScreen";
import { useTreeList } from "./use-tree-list";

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
