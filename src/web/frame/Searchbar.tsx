import { useEffect, useState } from "react";

import { editorPath, listTrees } from "../api-client/index";
import type { TreeSummary } from "../../core/trees/index";

import "./Searchbar.css";

async function loadEveryTree(): Promise<TreeSummary[]> {
  const lists = await Promise.all([listTrees("stories"), listTrees("templates"), listTrees("archive")]);
  return lists.flat();
}

/** Finds a Story or Template by name, from the top bar. */
export const Searchbar = () => {
  const [trees, setTrees] = useState<readonly TreeSummary[]>([]);
  const [search, setSearch] = useState("");
  useEffect(() => {
    // Without the list the search finds nothing; the console says why.
    loadEveryTree().then(setTrees, (error: unknown) => console.error("Couldn't load the search list", error));
  }, []);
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
