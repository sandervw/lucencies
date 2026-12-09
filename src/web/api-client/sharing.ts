// Calls for Share links: a Writer's own, and what a link shows.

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
import { useLoaded, type Loaded } from "./use-loaded";

const listBody = validation.object({ shareLinks: validation.array(shareLinkSchema) });

const linkPathOf = (treeId: string): string => `/api/share-links/${encodeURIComponent(treeId)}`;
/** The API path of what a Share link shows. */
export const readApiPathOf = (token: string): string => `/api/read/${encodeURIComponent(token)}`;

// The Writer's Share links, oldest first.
async function listShareLinks(): Promise<ShareLink[]> {
  const body = await apiRequest("/api/share-links", (raw) => listBody.parse(raw));
  return body.shareLinks;
}

type Ready = Readonly<{ status: "ready"; links: readonly ShareLink[] }>;
type Failed = Readonly<{ status: "failed" }>;

/** A Writer's Share links: loading, failed, or ready. */
export type ShareLinks = Loaded<Ready, Failed>;

const loadShareLinks = async (): Promise<Ready> => ({ status: "ready", links: await listShareLinks() });

const shareLinksFailure = (error: unknown): Failed => {
  console.error("Couldn't load the Share links", error);
  return { status: "failed" };
};

/** The Writer's Share links, and reload() to fetch them again. */
export const useShareLinks = (): Readonly<{ shareLinks: ShareLinks; reload: () => void }> => {
  const { loaded, reload } = useLoaded(loadShareLinks, shareLinksFailure);
  return { shareLinks: loaded, reload };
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
  return apiRequest(readApiPathOf(token), (raw) => sharedPageSchema.parse(raw));
}

/** One Part of a published Story. */
export function getPublishedPart(token: string, part: number): Promise<PublishedPart> {
  return apiRequest(`${readApiPathOf(token)}/parts/${part}`, (raw) => publishedPartSchema.parse(raw));
}

/** Copy a shared Template into the Writer's own Templates. */
export function copySharedTemplate(token: string): Promise<Tree> {
  return apiRequest(`${readApiPathOf(token)}/copies`, (raw) => treeSchema.parse(raw), { method: "POST" });
}
