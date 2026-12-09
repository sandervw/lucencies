import { useState } from "react";

import { editorPath } from "../api-client/index";

import { useWriterTrees } from "./WriterTrees";
import "./Searchbar.css";

/** Finds a Story or Template by name, from the top bar. */
export const Searchbar = () => {
  const { lists } = useWriterTrees();
  const [search, setSearch] = useState("");
  const trees = lists === undefined ? [] : [...lists.stories, ...lists.templates, ...lists.archive];
  const wanted = search.trim().toLowerCase();
  const found = wanted === "" ? [] : trees.filter((tree) => tree.name.toLowerCase().includes(wanted));
  return (
    <div className="searchbar">
      <div className="searchbar-field">
        <input
          className="input searchbar-input"
          type="search"
          aria-label="Search"
          placeholder="Search..."
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
      </div>
      {found.length === 0 ? null : (
        <>
          <div className="searchbar-results">
            <ul className="list" aria-label="Search results">
              {found.map((tree) => (
                <li className="searchbar-result" key={tree.id}>
                  <a className="link" href={editorPath(tree)}>
                    {tree.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="modal-backdrop" onClick={() => setSearch("")} />
        </>
      )}
    </div>
  );
};
