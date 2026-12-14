import { randomBytes } from "node:crypto";

/** Genera un id base64url no adivinable a partir de bytes aleatorios. */
export function newId(byteLength = 9): string {
  return randomBytes(byteLength).toString("base64url");
}

/** Id de grupo: ≥ 12 caracteres base64url (9 bytes → 12 caracteres). */
export function newGroupId(): string {
  return newId(9);
}

/** Id de participante. */
export function newParticipantId(): string {
  return newId(12);
}
