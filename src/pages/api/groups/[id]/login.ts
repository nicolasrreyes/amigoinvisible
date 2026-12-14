import type { APIRoute } from "astro";
import { getPublicGroup, loginGroup } from "../../../../lib/groups";
import { apiError, json } from "../../../../lib/http";
import { getClientIp, rateLimit } from "../../../../lib/ratelimit";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "../../../../lib/session";
import { parseLogin } from "../../../../lib/validation";

const WINDOW_MS = 10 * 60 * 1000;

export const POST: APIRoute = async ({ request, params, cookies, clientAddress }) => {
  const id = params.id;
  if (!id) return apiError(404, "No encontramos el grupo.");

  const ip = getClientIp(request, clientAddress);
  if (!rateLimit(`login:${ip}`, 20, WINDOW_MS).allowed) {
    return apiError(429, "Demasiados intentos. Probá de nuevo en unos minutos.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "Datos incorrectos.");
  }

  const parsed = parseLogin(body);
  if (!parsed.ok) {
    return apiError(401, "Datos incorrectos.");
  }

  const outcome = await loginGroup(id, parsed.value.whatsapp, parsed.value.pin);
  if (!outcome.ok) {
    if (outcome.error === "locked") {
      return apiError(
        429,
        "Demasiados intentos fallidos. Probá de nuevo en 15 minutos.",
      );
    }
    return apiError(401, "Datos incorrectos.");
  }

  const token = createSessionToken({ groupId: id, participantId: outcome.participantId });
  cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());

  const group = await getPublicGroup(id);
  return json({ ok: true, group });
};
