// Calls for Share links: a Writer's own, and what a link shows.

import { useCallback, useEffect, useState } from "react";
import * as validation from "zod";

import {
  publishedPartSchema,
  shareLinkSchema,
  sharedPageSchema,
  treeSchema,
  type PublishedPart,
  type Headings,
  type ShareLink,
  type SharedPage,
  type Tree,
} from "../../core/trees/index";
import { apiRequest, ignoreBody } from "./request";

const listBody = validation.object({ shareLinks: validation.array(shareLinkSchema) });

const linkPathOf = (treeId: string): string => `/api/share-links/${encodeURIComponent(treeId)}`;
const readPathOf = (token: string): string => `/api/read/${encodeURIComponent(token)}`;

/** The Writer's Share links, oldest first. */
export async function listShareLinks(): Promise<ShareLink[]> {
  const body = await apiRequest("/api/share-links", (raw) => listBody.parse(raw));
  return body.shareLinks;
}

/** A Writer's Share links: loading, failed, or ready. */
export type ShareLinks =
  | Readonly<{ status: "loading" }>
  | Readonly<{ status: "failed" }>
  | Readonly<{ status: "ready"; links: readonly ShareLink[] }>;

/** The Writer's Share links, and reload() to fetch them again. */
export const useShareLinks = (): Readonly<{ shareLinks: ShareLinks; reload: () => void }> => {
  const [shareLinks, setShareLinks] = useState<ShareLinks>({ status: "loading" });
  const reload = useCallback(() => {
    listShareLinks().then(
      (links) => setShareLinks({ status: "ready", links }),
      (error: unknown) => {
        console.error("Couldn't load the Share links", error);
        setShareLinks({ status: "failed" });
      },
    );
  }, []);
  useEffect(reload, [reload]);
  return { shareLinks, reload };
};

/** Publish or republish a Story. */
export function publishStory(treeId: string, headings: Headings): Promise<ShareLink> {
  return apiRequest(linkPathOf(treeId), (raw) => shareLinkSchema.parse(raw), { method: "PUT", body: headings });
}

/** Share a Template; one already shared keeps its Share link. */
export function shareTemplate(treeId: string): Promise<ShareLink> {
  return apiRequest(linkPathOf(treeId), (raw) => shareLinkSchema.parse(raw), { method: "PUT" });
}

/** Show or hide a published Story's headings. */
export async function setHeadings(treeId: string, headings: Headings): Promise<void> {
  await apiRequest(linkPathOf(treeId), ignoreBody, { method: "PATCH", body: headings });
}

/** Unpublish a Story or stop sharing a Template. */
export async function endShareLink(treeId: string): Promise<void> {
  await apiRequest(linkPathOf(treeId), ignoreBody, { method: "DELETE" });
}

/** What a Share link shows; a dead link throws a 404 ApiError. */
export function getSharedPage(token: string): Promise<SharedPage> {
  return apiRequest(readPathOf(token), (raw) => sharedPageSchema.parse(raw));
}

/** One Part of a published Story. */
export function getPublishedPart(token: string, part: number): Promise<PublishedPart> {
  return apiRequest(`${readPathOf(token)}/parts/${part}`, (raw) => publishedPartSchema.parse(raw));
}

/** Copy a shared Template into the Writer's own Templates. */
export function copySharedTemplate(token: string): Promise<Tree> {
  return apiRequest(`${readPathOf(token)}/copies`, (raw) => treeSchema.parse(raw), { method: "POST" });
}
