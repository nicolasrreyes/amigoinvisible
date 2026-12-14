import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Participant, PinHash } from "./types";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

const KEY_LENGTH = 32;
const SALT_BYTES = 16;

export const PIN_PATTERN = /^\d{4}$/;
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_DURATION_MS = 15 * 60 * 1000;

export function isValidPin(pin: string): boolean {
  return PIN_PATTERN.test(pin);
}

/** Hashea una clave de 4 dígitos con scrypt y una sal propia. */
export async function hashPin(pin: string): Promise<PinHash> {
  const salt = randomBytes(SALT_BYTES).toString("base64");
  const derived = await scrypt(pin, salt, KEY_LENGTH);
  return { salt, hash: derived.toString("base64") };
}

/** Verifica una clave contra su hash almacenado en tiempo constante. */
export async function verifyPin(pin: string, stored: PinHash): Promise<boolean> {
  const derived = await scrypt(pin, stored.salt, KEY_LENGTH);
  const expected = Buffer.from(stored.hash, "base64");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(derived, expected);
}

export function isLocked(participant: Participant, now = Date.now()): boolean {
  if (!participant.lockedUntil) return false;
  return new Date(participant.lockedUntil).getTime() > now;
}

/** Registra un intento fallido y bloquea al llegar al máximo. */
export function registerFailedAttempt(participant: Participant, now = Date.now()): void {
  participant.failedAttempts += 1;
  if (participant.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    participant.lockedUntil = new Date(now + LOCK_DURATION_MS).toISOString();
    participant.failedAttempts = 0;
  }
}

/** Limpia el estado de bloqueo tras un ingreso correcto o al expirar el bloqueo. */
export function resetAttempts(participant: Participant): void {
  participant.failedAttempts = 0;
  participant.lockedUntil = null;
}
