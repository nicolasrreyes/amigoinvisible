import type { APIRoute } from "astro";
import { getParticipantResult } from "../../../../lib/groups";
import { apiError, json } from "../../../../lib/http";
import { SESSION_COOKIE_NAME, verifySessionToken } from "../../../../lib/session";

export const GET: APIRoute = async ({ params, cookies }) => {
  const id = params.id;
  if (!id) return apiError(404, "No encontramos el grupo.");

  const token = cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? verifySessionToken(token) : null;
  if (!session || session.groupId !== id) {
    return apiError(401, "Iniciá sesión para ver tu resultado.");
  }

  const outcome = await getParticipantResult(id, session.participantId);
  switch (outcome.status) {
    case "not-found":
      return apiError(401, "Iniciá sesión para ver tu resultado.");
    case "not-drawn":
      return json({ status: "not-drawn" }, 409);
    case "ok":
      return json({ receiver: outcome.receiver });
  }
};
