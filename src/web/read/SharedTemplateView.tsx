import { useState } from "react";

import type { Reader } from "../../core/achievements/index";
import { copySharedTemplate, describeProblem, editorPath } from "../api-client/index";
import type { SharedBranch, SharedTemplate } from "../../core/trees/index";
import { ShownText } from "../frame/index";

import { ShareLinkMarksRow } from "./Marks";
import { ReadLayout } from "./ReadLayout";
import { ReadTitle } from "./ReadTitle";
import type { Marks } from "./use-share-link-marks";
import "./SharedTemplateView.css";

type Copying =
  | Readonly<{ status: "idle" }>
  | Readonly<{ status: "copying" }>
  | Readonly<{ status: "copied"; path: string }>
  | Readonly<{ status: "failed"; problem: string }>;

interface CopyOfferProps {
  readonly token: string;
  /** Who reads, from the marks; undefined until they load. */
  readonly reader: Reader | undefined;
}

// Sign up for a Visitor; for a Writer, copy into their Templates.
const CopyOffer = ({ token, reader }: CopyOfferProps) => {
  const [copying, setCopying] = useState<Copying>({ status: "idle" });
  if (reader === "visitor") {
    return (
      <a className="button" href="/signup">
        Sign up to copy
      </a>
    );
  }
  if (reader === undefined) return null;
  if (copying.status === "copied") {
    return (
      <p role="status">
        <strong>Copied to your Templates.</strong>{" "}
        <a className="read-inline-link" href={copying.path}>
          Open your copy
        </a>
      </p>
    );
  }
  const copy = () => {
    setCopying({ status: "copying" });
    copySharedTemplate(token).then(
      (tree) => setCopying({ status: "copied", path: editorPath(tree) }),
      (error: unknown) => setCopying({ status: "failed", problem: describeProblem(error, "Couldn't copy. Try again.") }),
    );
  };
  return (
    <div>
      <button className="button" type="button" disabled={copying.status === "copying"} onClick={copy}>
        Copy to my Templates
      </button>
      {copying.status === "failed" ? <p role="alert">{copying.problem}</p> : null}
    </div>
  );
};

interface BranchListProps {
  readonly branches: readonly SharedBranch[];
  readonly label?: string;
}

// The read-only outline: each Branch's name, Word weight, and note.
const BranchList = ({ branches, label }: BranchListProps) => (
  <ul className="read-outline list" aria-label={label}>
    {branches.map((branch, index) => (
      <li key={index}>
        <div className="read-branch">
          <span className="label">{branch.name}</span>
          <span className="page-meta">{branch.wordWeight}%</span>
        </div>
        <ShownText text={branch.text} />
        {branch.children.length === 0 ? null : <BranchList branches={branch.children} />}
      </li>
    ))}
  </ul>
);

interface SharedTemplateViewProps {
  readonly token: string;
  readonly template: SharedTemplate;
  readonly marks: Marks;
}

/** A shared Template: its notes and Word weights, and a copy offer. */
export const SharedTemplateView = ({ token, template, marks }: SharedTemplateViewProps) => {
  const reader = marks.marks?.reader;
  const logIn =
    reader === "visitor" ? (
      <a className="button-plain" href="/login">
        Log in
      </a>
    ) : null;
  return (
    <ReadLayout links={logIn}>
      <main className="container">
        <header>
          <ReadTitle>{template.name}</ReadTitle>
          <p className="page-meta">A Template by {template.penName}</p>
          <ShareLinkMarksRow token={token} marks={marks} work="template" />
        </header>
        <ShownText text={template.text} />
        <CopyOffer token={token} reader={reader} />
        <p className="page-meta">A copy is yours to keep and change. Each Branch shows its Word weight.</p>
        <BranchList branches={template.branches} label={`Branches of ${template.name}`} />
      </main>
    </ReadLayout>
  );
};
