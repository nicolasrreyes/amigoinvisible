import { beforeEach, describe, expect, it } from "vitest";
import { createSessionToken, verifySessionToken } from "./session";

beforeEach(() => {
  process.env.SESSION_SECRET = "un-secreto-de-prueba-largo-1234567890";
  process.env.PUBLIC_BASE_URL = "https://regaloamigo.nicolasreyes.com.ar";
});

describe("session", () => {
  it("crea y verifica un token válido", () => {
    const token = createSessionToken({ groupId: "g1", participantId: "p1" });
    const payload = verifySessionToken(token);
    expect(payload?.groupId).toBe("g1");
    expect(payload?.participantId).toBe("p1");
  });

  it("rechaza un token manipulado", () => {
    const token = createSessionToken({ groupId: "g1", participantId: "p1" });
    const tampered = token.slice(0, -2) + "xx";
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("rechaza un token expirado", () => {
    const now = Date.now();
    const token = createSessionToken({ groupId: "g1", participantId: "p1" }, now);
    const in31days = now + 31 * 24 * 60 * 60 * 1000;
    expect(verifySessionToken(token, in31days)).toBeNull();
  });

  it("rechaza tokens con formato inválido", () => {
    expect(verifySessionToken("sindotess")).toBeNull();
    expect(verifySessionToken("a.b.c")).toBeNull();
  });

  it("cambia la firma si cambia el secreto", () => {
    const token = createSessionToken({ groupId: "g1", participantId: "p1" });
    process.env.SESSION_SECRET = "otro-secreto-distinto-9876543210";
    expect(verifySessionToken(token)).toBeNull();
  });
});
