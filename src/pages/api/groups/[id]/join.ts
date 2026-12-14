import type { APIRoute } from "astro";
import { joinGroup, toPublicGroup } from "../../../../lib/groups";
import { apiError, json } from "../../../../lib/http";
import { getClientIp, rateLimit } from "../../../../lib/ratelimit";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "../../../../lib/session";
import { isHoneypot, parseJoin } from "../../../../lib/validation";

const WINDOW_MS = 10 * 60 * 1000;

export const POST: APIRoute = async ({ request, params, cookies, clientAddress }) => {
  const id = params.id;
  if (!id) return apiError(404, "No encontramos el grupo.");

  const ip = getClientIp(request, clientAddress);
  if (!rateLimit(`join:${ip}`, 30, WINDOW_MS).allowed) {
    return apiError(429, "Demasiados intentos. Probá de nuevo en unos minutos.");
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

  const parsed = parseJoin(body);
  if (!parsed.ok) {
    return apiError(400, parsed.error);
  }

  const outcome = await joinGroup(id, parsed.value);
  if (!outcome.ok) {
    switch (outcome.error) {
      case "not-found":
        return apiError(404, "No encontramos el grupo.");
      case "closed":
        return apiError(409, "El grupo ya fue sorteado y no admite más registros.");
      case "full":
        return apiError(409, "El grupo ya está completo.");
      case "duplicate-whatsapp":
        return apiError(409, "Ese WhatsApp ya está anotado en el grupo.");
      case "invalid":
        return apiError(400, "Datos inválidos.");
    }
  }

  const token = createSessionToken({ groupId: id, participantId: outcome.participantId });
  cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());

  return json({
    group: toPublicGroup(outcome.group),
    participantId: outcome.participantId,
    drawn: outcome.drawn,
    receiver: outcome.receiver ?? null,
  });
};
