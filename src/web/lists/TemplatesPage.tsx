import { createTree, describeProblem, editorPath } from "../api-client/index";
import type { TreeSummary } from "../../core/trees/index";
import { WriterPage } from "../frame/index";

import { DeleteButton, DropZone, ImportButton, ListScreen, NewTreeForm, useTreeList } from "./TreeList";

const TemplatesList = () => {
  const list = useTreeList("templates");
  // Start from Template, then open the new Story.
  const startStory = async (template: TreeSummary) => {
    try {
      window.location.assign(editorPath(await createTree({ from: "template", templateId: template.id })));
    } catch (error) {
      list.showProblem(describeProblem(error, "Couldn't start the Story. Try again."));
    }
  };
  return (
    <ListScreen
      title="Templates"
      list={list}
      tools={
        <>
          <NewTreeForm kind="template" list={list} />
          <div className="display-flex">
            <ImportButton kind="template" list={list} />
          </div>
        </>
      }
      side={
        <DropZone>
          <a className="link" href="/stories">
            Stories
          </a>
          <p className="card-description">Drag a Template here to start a Story.</p>
        </DropZone>
      }
      onDrop={(template) => void startStory(template)}
      actionsFor={(template) => (
        <>
          <button className="btn" type="button" onClick={() => void startStory(template)}>
            Start a Story
          </button>
          <DeleteButton tree={template} list={list} />
        </>
      )}
    />
  );
};

/** The Templates list: create, import, search, start a Story, delete. */
export const TemplatesPage = () => (
  <WriterPage>
    <TemplatesList />
  </WriterPage>
);
