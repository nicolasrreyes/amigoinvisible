import { describe, expect, it } from "vitest";
import {
  isLocked,
  isValidPin,
  registerFailedAttempt,
  resetAttempts,
  verifyPin,
  hashPin,
  MAX_FAILED_ATTEMPTS,
} from "./pin";
import type { Participant } from "./types";

function makeParticipant(): Participant {
  return {
    id: "p1",
    name: "Ana",
    whatsapp: "5492271123456",
    pin: { salt: "", hash: "" },
    failedAttempts: 0,
    lockedUntil: null,
    gifts: ["algo"],
    joinedAt: new Date().toISOString(),
    receiverId: null,
  };
}

describe("pin", () => {
  it("valida el formato de 4 dígitos", () => {
    expect(isValidPin("1234")).toBe(true);
    expect(isValidPin("0000")).toBe(true);
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("12345")).toBe(false);
    expect(isValidPin("12a4")).toBe(false);
  });

  it("hashea y verifica correctamente", async () => {
    const stored = await hashPin("4321");
    expect(await verifyPin("4321", stored)).toBe(true);
    expect(await verifyPin("1234", stored)).toBe(false);
  });

  it("usa sal distinta por participante", async () => {
    const a = await hashPin("1111");
    const b = await hashPin("1111");
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });

  it("bloquea tras 5 fallos seguidos durante 15 minutos", () => {
    const participant = makeParticipant();
    const now = Date.now();
    for (let i = 0; i < MAX_FAILED_ATTEMPTS - 1; i++) {
      registerFailedAttempt(participant, now);
      expect(isLocked(participant, now)).toBe(false);
    }
    registerFailedAttempt(participant, now);
    expect(isLocked(participant, now)).toBe(true);

    const in14min = now + 14 * 60 * 1000;
    expect(isLocked(participant, in14min)).toBe(true);
    const in16min = now + 16 * 60 * 1000;
    expect(isLocked(participant, in16min)).toBe(false);
  });

  it("resetea los intentos tras un ingreso correcto", () => {
    const participant = makeParticipant();
    registerFailedAttempt(participant);
    registerFailedAttempt(participant);
    resetAttempts(participant);
    expect(participant.failedAttempts).toBe(0);
    expect(participant.lockedUntil).toBeNull();
  });
});
