// Turnstile siteverify for the bot-checked auth forms.

import * as validation from "zod";

import { BOT_CHECK_HEADER } from "../../core/accounts/index";
import { CLIENT_ADDRESS_HEADER } from "../guards/client-address";
import { isLocalHost } from "../hosts";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
// Cloudflare's published always-pass test secret, used on local hosts only.
const TEST_SECRET_KEY = "1x0000000000000000000000000000000AA";

const siteverifyResult = validation.object({ success: validation.boolean() });

function secretFor(environment: CloudflareBindings, url: string): string {
  if (isLocalHost(url)) {
    return TEST_SECRET_KEY;
  }
  if (!environment.TURNSTILE_SECRET_KEY) {
    throw new Error("TURNSTILE_SECRET_KEY is not set");
  }
  return environment.TURNSTILE_SECRET_KEY;
}

/** True when the request's Turnstile token passes siteverify. */
export async function passesTurnstile(environment: CloudflareBindings, request: Request): Promise<boolean> {
  const token = request.headers.get(BOT_CHECK_HEADER);
  if (!token) {
    return false;
  }
  const form = new FormData();
  form.append("secret", secretFor(environment, request.url));
  form.append("response", token);
  const remoteIp = request.headers.get(CLIENT_ADDRESS_HEADER);
  if (remoteIp) {
    form.append("remoteip", remoteIp);
  }
  const response = await fetch(SITEVERIFY_URL, { method: "POST", body: form });
  if (!response.ok) {
    throw new Error(`Turnstile siteverify answered ${response.status}`);
  }
  return siteverifyResult.parse(await response.json()).success;
}
