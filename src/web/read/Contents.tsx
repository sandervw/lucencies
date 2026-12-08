import type { MouseEvent } from "react";

import type { PartSummary } from "../../core/trees/index";
import "./Contents.css";

interface ContentsProps {
  readonly parts: readonly PartSummary[];
  readonly partInView: number;
  readonly onChoose: (part: number) => void;
}

/** The Story's Parts, hung from the top bar; one jumps there. */
export const Contents = ({ parts, partInView, onChoose }: ContentsProps) => (
  <div className="container read-contents" id="read-contents">
    <h2 className="page-title">Contents</h2>
    <ol className="list">
      {parts.map((part, number) => (
        <li key={number}>
          <a
            className="link"
            href="#"
            aria-current={number === partInView ? "location" : undefined}
            onClick={(event: MouseEvent) => {
              event.preventDefault();
              onChoose(number);
            }}
          >
            {part.name === "" ? `Part ${number + 1}` : part.name}
          </a>
        </li>
      ))}
    </ol>
  </div>
);
