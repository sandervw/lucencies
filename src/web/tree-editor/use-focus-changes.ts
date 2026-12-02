// What a drop does to the Tree.

import { useState } from "react";

import { deleteTree, describeProblem, sendEdit } from "../api-client/index";
import { addedTypeOf, createdNameOf, type Place, type Tree } from "../../core/trees/index";
import { ARCHIVE_ID, BIN_ID, CREATE_ID, shelvedOf, type ArchiveMove, type Draft } from "../frame/index";

import { showNode } from "./focus";
import { listPathOf } from "./FocusedNode";
import { moveForDrop, positionForDrop } from "./moves";
import type { TreeEditor } from "./use-tree-editor";

interface Wanted {
  readonly tree: Tree;
  readonly focus: Place;
  readonly editor: TreeEditor;
  readonly draft: Draft;
}

/** What the archive area does with a carried card, if anything. */
export function archiveMoveFor(tree: Tree, carriedId: string | undefined): ArchiveMove | undefined {
  // Only a Story's Root is archived or restored.
  if (tree.kind !== "story" || carriedId !== tree.root.id) return undefined;
  return tree.archived ? "restore" : "archive";
}

/** The changes made from the Node in focus, and their problem line. */
export interface FocusChanges {
  readonly drop: (cardId: string, targetId: string) => void;
  readonly isAskingDelete: boolean;
  readonly deleteFocus: () => void;
  readonly cancelDelete: () => void;
  readonly problem: string | undefined;
}

/** Turn drops on and from the Node in focus into changes. */
export const useFocusChanges = ({ tree, focus, editor, draft }: Wanted): FocusChanges => {
  const [isAskingDelete, setAskingDelete] = useState(false);
  const [problem, setProblem] = useState<string>();
  const { edit } = editor;

  // The Writer leaves for the list once the request has answered.
  const leaveAfter = async (request: () => Promise<void>, failure: string) => {
    await editor.settle();
    try {
      await request();
      window.location.assign(listPathOf(tree));
    } catch (error) {
      setProblem(describeProblem(error, failure));
    }
  };

  const moveBetweenLists = (cardId: string) => {
    const move = archiveMoveFor(tree, cardId);
    if (move === undefined) return;
    void leaveAfter(() => sendEdit(tree.id, { type: move }), "Couldn't move the Story. Try again.");
  };

  const deleteFocus = () => {
    setAskingDelete(false);
    if (focus.parent === undefined) {
      void leaveAfter(() => deleteTree(tree.id), "Couldn't delete it. Try again.");
      return;
    }
    showNode(focus.parent.id);
    edit({ type: "remove", nodeId: focus.node.id });
  };

  // The create card's Node: added, then named, then given its text.
  const addDrafted = (position: number) => {
    const nodeId = crypto.randomUUID();
    if (!edit({ type: "add", parentId: focus.node.id, nodeId, position })) return;
    edit({ type: "rename", nodeId, name: createdNameOf(draft.name, addedTypeOf(tree.kind)) });
    if (draft.text !== "") edit({ type: "setText", nodeId, text: draft.text });
  };

  // The Node in focus asks first; a child goes at once.
  const bin = (cardId: string) => {
    if (cardId === focus.node.id) {
      setAskingDelete(true);
    } else if (focus.node.children.some((child) => child.id === cardId)) {
      edit({ type: "remove", nodeId: cardId });
    }
  };

  const drop = (cardId: string, targetId: string) => {
    if (targetId === BIN_ID) {
      bin(cardId);
      return;
    }
    if (targetId === ARCHIVE_ID) {
      moveBetweenLists(cardId);
      return;
    }
    // A new card lands where it is placed.
    const position = positionForDrop(focus.node.children, targetId);
    if (cardId === CREATE_ID) {
      addDrafted(position);
      return;
    }
    const shelved = shelvedOf(cardId);
    if (shelved !== undefined) {
      const add = { parentId: focus.node.id, templateId: shelved.templateId, branchId: shelved.nodeId, position };
      editor.addFromTemplate(add);
      return;
    }
    const move = moveForDrop(focus.node, cardId, targetId);
    if (move !== undefined) edit(move);
  };

  return { drop, isAskingDelete, deleteFocus, cancelDelete: () => setAskingDelete(false), problem };
};
