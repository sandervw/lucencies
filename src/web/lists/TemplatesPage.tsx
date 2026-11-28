import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { createTemplate, deleteTree, describeProblem, listTemplates } from "../api-client/index";
import { NAME_LENGTH_CAP, type TreeSummary } from "../../core/trees/index";
import { ConfirmModal, WriterPage } from "../frame/index";

interface TemplateRowsProps {
  readonly templates: readonly TreeSummary[];
  readonly search: string;
  readonly onDelete: (template: TreeSummary) => void;
}

const TemplateRows = ({ templates, search, onDelete }: TemplateRowsProps) => {
  const wanted = search.trim().toLowerCase();
  const shown = templates.filter((template) => template.name.toLowerCase().includes(wanted));
  if (shown.length === 0) {
    return <p className="card-description">{templates.length === 0 ? "No Templates yet." : "No Templates match."}</p>;
  }
  return (
    <ul className="list" aria-label="Templates">
      {shown.map((template) => (
        <li className="list-item" key={template.id}>
          <div className="card-header">
            <a className="link flex-child-grow" href={`/templates/${template.id}`}>
              {template.name}
            </a>
            <button className="btn-danger" type="button" onClick={() => onDelete(template)}>
              Delete<span className="display-none"> {template.name}</span>
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
};

const TemplatesList = () => {
  const [templates, setTemplates] = useState<readonly TreeSummary[]>();
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [problem, setProblem] = useState<string>();
  const [doomed, setDoomed] = useState<TreeSummary>();

  useEffect(() => {
    listTemplates().then(setTemplates, (error: unknown) =>
      setProblem(describeProblem(error, "Couldn't load your Templates. Reload the page.")),
    );
  }, []);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const tree = await createTemplate(name);
      window.location.assign(`/templates/${tree.id}`);
    } catch (error) {
      setProblem(describeProblem(error, "Couldn't create the Template. Try again."));
    }
  };

  const confirmDelete = async (template: TreeSummary) => {
    setDoomed(undefined);
    try {
      await deleteTree(template.id);
      setTemplates((current) => current?.filter((other) => other.id !== template.id));
    } catch (error) {
      setProblem(describeProblem(error, "Couldn't delete the Template. Try again."));
    }
  };

  return (
    <main className="page container">
      <h1 className="page-title">Templates</h1>
      <div className="display-flex-column gap-small">
        <form className="display-flex gap-small" onSubmit={create}>
          <input
            className="input-stretch"
            aria-label="New Template name"
            placeholder="New Template name"
            required
            maxLength={NAME_LENGTH_CAP}
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
          <button className="btn" type="submit">
            Create
          </button>
        </form>
        <input
          className="input"
          type="search"
          aria-label="Search Templates"
          placeholder="Search Templates"
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        {problem === undefined ? null : <p role="alert">{problem}</p>}
      </div>
      {templates === undefined ? null : <TemplateRows templates={templates} search={search} onDelete={setDoomed} />}
      {doomed === undefined ? null : (
        <ConfirmModal
          question={`Delete the Template "${doomed.name}"? This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={() => void confirmDelete(doomed)}
          onCancel={() => setDoomed(undefined)}
        />
      )}
    </main>
  );
};

/** The Templates list: create, search by name, open, and delete. */
export const TemplatesPage = () => (
  <WriterPage>
    <TemplatesList />
  </WriterPage>
);

/** The Stories list; Stories arrive with the next issue. */
export const StoriesPage = () => (
  <WriterPage>
    <main className="page container">
      <h1 className="page-title">Stories</h1>
      <p className="card-description">No Stories yet.</p>
    </main>
  </WriterPage>
);
