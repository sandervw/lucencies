// Pen names and Share links, for the sharing and achievements tests.

import { expect } from "vitest";

import type { Headings, ShareLink } from "../../src/core/trees/index";
import { send } from "./auth-requests";
import { testWriter, type TestWriter } from "./billing-requests";

const HEADINGS_ON: Headings = { showHeadings: true };

/** A new Writer with the Pen name Quill, sent untrimmed. */
export async function penNamed(label: string): Promise<TestWriter> {
  const writer = await testWriter(label);
  expect((await send("PATCH", "/api/me", writer.cookie, { penName: " Quill " })).status).toBe(204);
  return writer;
}

/** Ask to publish a Story or share a Template. */
export function requestShare(writer: TestWriter, treeId: string, headings: Headings = HEADINGS_ON): Promise<Response> {
  return send("PUT", `/api/share-links/${treeId}`, writer.cookie, headings);
}

/** Publish a Story or share a Template; answers its Share link. */
export async function share(writer: TestWriter, treeId: string, headings: Headings = HEADINGS_ON): Promise<ShareLink> {
  const response = await requestShare(writer, treeId, headings);
  expect(response.status).toBe(200);
  return response.json();
}
