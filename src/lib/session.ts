import { createHmac, timingSafeEqual } from "node:crypto";
import { getPublicBaseUrl, getSessionSecret } from "./env";

export const SESSION_COOKIE_NAME = "ra_session";
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export interface SessionPayload {
  groupId: string;
  participantId: string;
  /** Expiración en segundos desde epoch. */
  exp: number;
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

/** Crea un token de sesión firmado (HMAC-SHA256) con vigencia de 30 días. */
export function createSessionToken(
  data: { groupId: string; participantId: string },
  now = Date.now(),
): string {
  const secret = getSessionSecret();
  const payload: SessionPayload = {
    groupId: data.groupId,
    participantId: data.participantId,
    exp: Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded, secret)}`;
}

/** Verifica la firma y la vigencia del token. Devuelve null si no es válido. */
export function verifySessionToken(token: string, now = Date.now()): SessionPayload | null {
  const secret = getSessionSecret();
  const dot = token.indexOf(".");
  if (dot <= 0 || dot === token.length - 1) return null;

  const encoded = token.slice(0, dot);
  const providedSig = token.slice(dot + 1);
  const expectedSig = sign(encoded, secret);

  const provided = Buffer.from(providedSig);
  const expected = Buffer.from(expectedSig);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return null;
  }

  let payload: SessionPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
  } catch {
    return null;
  }

  if (
    typeof payload.groupId !== "string" ||
    typeof payload.participantId !== "string" ||
    typeof payload.exp !== "number"
  ) {
    return null;
  }

  if (payload.exp * 1000 <= now) return null;

  return payload;
}

export function sessionCookieOptions(): {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
} {
  return {
    httpOnly: true,
    secure: getPublicBaseUrl().startsWith("https://"),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
