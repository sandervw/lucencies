// Calls for achievements: the page, notices, badges, likes, reading.

import {
  achievementsPageSchema,
  noticesSchema,
  shareLinkMarksSchema,
  storyBadgesSchema,
  type AchievementsPage,
  type Award,
  type NamedBadge,
  type ShareLinkMarks,
} from "../../core/achievements/index";
import { apiRequest, ignoreBody } from "./request";

const marksPathOf = (token: string): string => `/api/read/${encodeURIComponent(token)}`;
const parseMarks = (raw: unknown): ShareLinkMarks => shareLinkMarksSchema.parse(raw);

/** The signed-in Writer's Achievements page. */
export function getAchievementsPage(): Promise<AchievementsPage> {
  return apiRequest("/api/achievements", (raw) => achievementsPageSchema.parse(raw));
}

/** Earned achievements the Writer has not been shown yet. */
export async function getNotices(): Promise<Award[]> {
  const body = await apiRequest("/api/achievements/notices", (raw) => noticesSchema.parse(raw));
  return body.notices;
}

/** Tell the API these notices were shown. */
export async function markNoticesSeen(ids: readonly string[]): Promise<void> {
  await apiRequest("/api/achievements/notices/seen", ignoreBody, { method: "POST", body: { ids } });
}

/** The badges one of the Writer's Stories has earned. */
export async function getStoryBadges(treeId: string): Promise<NamedBadge[]> {
  const path = `/api/achievements/stories/${encodeURIComponent(treeId)}`;
  const body = await apiRequest(path, (raw) => storyBadgesSchema.parse(raw));
  return body.badges;
}

/** A Share link's badges and likes, for whoever reads it. */
export function getShareLinkMarks(token: string): Promise<ShareLinkMarks> {
  return apiRequest(`${marksPathOf(token)}/marks`, parseMarks);
}

/** Like a Share link; answers its marks after. */
export function likeShareLink(token: string): Promise<ShareLinkMarks> {
  return apiRequest(`${marksPathOf(token)}/like`, parseMarks, { method: "PUT" });
}

/** Take back a like; answers the link's marks after. */
export function unlikeShareLink(token: string): Promise<ShareLinkMarks> {
  return apiRequest(`${marksPathOf(token)}/like`, parseMarks, { method: "DELETE" });
}

/** Tell the API how far into a published Story the Writer read. */
export async function sendReadingBeat(token: string, wordsReached: number): Promise<void> {
  await apiRequest(`${marksPathOf(token)}/reading`, ignoreBody, { method: "POST", body: { wordsReached } });
}
