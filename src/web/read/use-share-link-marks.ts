// A Share link's marks, loaded beside the page; likes replace them.

import { useEffect, useState } from "react";

import type { ShareLinkMarks } from "../../core/achievements/index";
import { ApiError, getShareLinkMarks } from "../api-client/index";

/** A Share link's badges and likes, once loaded, and their replacement. */
export type Marks = Readonly<{
  marks: ShareLinkMarks | undefined;
  replace: (marks: ShareLinkMarks) => void;
}>;

/** Load a Share link's marks; a dead link has none. */
export const useShareLinkMarks = (token: string): Marks => {
  const [marks, replace] = useState<ShareLinkMarks>();
  useEffect(() => {
    getShareLinkMarks(token).then(replace, (error: unknown) => {
      // The page itself says when a link is dead.
      const isDeadLink = error instanceof ApiError && error.status === 404;
      if (!isDeadLink) console.error("Couldn't load the Share link's badges and likes", error);
    });
  }, [token]);
  return { marks, replace };
};
