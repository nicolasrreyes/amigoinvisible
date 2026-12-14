import type { APIRoute } from "astro";
import { createGroup, toPublicGroup } from "../../../lib/groups";
import { apiError, json } from "../../../lib/http";
import { getClientIp, rateLimit } from "../../../lib/ratelimit";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "../../../lib/session";
import { isHoneypot, parseCreateGroup } from "../../../lib/validation";

const HOUR_MS = 60 * 60 * 1000;

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const ip = getClientIp(request, clientAddress);
  if (!rateLimit(`create:${ip}`, 10, HOUR_MS).allowed) {
    return apiError(429, "Demasiados intentos. Probá de nuevo más tarde.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "Solicitud inválida.");
  }

  if (isHoneypot(body)) {
    return apiError(400, "Solicitud inválida.");
  }

  const parsed = parseCreateGroup(body);
  if (!parsed.ok) {
    return apiError(400, parsed.error);
  }

  const group = await createGroup(parsed.value);
  const creator = group.participants[0];
  if (!creator) {
    return apiError(500, "No se pudo crear el grupo.");
  }

  const token = createSessionToken({ groupId: group.id, participantId: creator.id });
  cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());

  return json({ group: toPublicGroup(group) }, 201);
};
