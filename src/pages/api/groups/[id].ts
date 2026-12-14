import type { APIRoute } from "astro";
import { getPublicGroup } from "../../../lib/groups";
import { apiError, json } from "../../../lib/http";

export const GET: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) return apiError(404, "No encontramos el grupo.");

  const group = await getPublicGroup(id);
  if (!group) return apiError(404, "No encontramos el grupo.");

  return json({ group });
};
