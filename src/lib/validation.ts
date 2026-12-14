import { isValidPin } from "./pin";
import { normalizeWhatsapp } from "./phone";

export const LIMITS = {
  groupName: 50,
  participantName: 40,
  gift: 80,
  minSize: 3,
  maxSize: 10,
  minGifts: 1,
  maxGifts: 3,
} as const;

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export interface CreateGroupData {
  groupName: string;
  size: number;
  name: string;
  whatsapp: string;
  pin: string;
  gifts: string[];
}

export interface JoinData {
  name: string;
  whatsapp: string;
  pin: string;
  gifts: string[];
}

export interface LoginData {
  whatsapp: string;
  pin: string;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asRecord(body: unknown): Record<string, unknown> | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

function parseGifts(raw: unknown): ParseResult<string[]> {
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Agregá al menos un regalo." };
  }
  const gifts = raw.map((gift) => asString(gift).trim()).filter((gift) => gift.length > 0);
  if (gifts.length < LIMITS.minGifts) {
    return { ok: false, error: "Agregá al menos un regalo." };
  }
  if (gifts.length > LIMITS.maxGifts) {
    return { ok: false, error: `Podés cargar hasta ${LIMITS.maxGifts} regalos.` };
  }
  if (gifts.some((gift) => gift.length > LIMITS.gift)) {
    return { ok: false, error: `Cada regalo puede tener hasta ${LIMITS.gift} caracteres.` };
  }
  return { ok: true, value: gifts };
}

function parseName(raw: unknown): ParseResult<string> {
  const name = asString(raw).trim();
  if (name.length < 1) return { ok: false, error: "Escribí tu nombre." };
  if (name.length > LIMITS.participantName) {
    return { ok: false, error: `El nombre puede tener hasta ${LIMITS.participantName} caracteres.` };
  }
  return { ok: true, value: name };
}

function parsePin(raw: unknown): ParseResult<string> {
  const pin = asString(raw).trim();
  if (!isValidPin(pin)) {
    return { ok: false, error: "La clave debe tener exactamente 4 dígitos." };
  }
  return { ok: true, value: pin };
}

function parsePinConfirm(raw: unknown, pin: string): ParseResult<string> {
  const confirm = asString(raw).trim();
  if (confirm !== pin) {
    return { ok: false, error: "Las claves no coinciden." };
  }
  return { ok: true, value: confirm };
}

function parseWhatsapp(raw: unknown): ParseResult<string> {
  const normalized = normalizeWhatsapp(asString(raw));
  if (!normalized) {
    return { ok: false, error: "Escribí un WhatsApp válido de Argentina." };
  }
  return { ok: true, value: normalized };
}

/** Detecta si un bot completó el campo honeypot oculto. */
export function isHoneypot(body: unknown): boolean {
  const record = asRecord(body);
  if (!record) return false;
  const trap = record.website;
  return typeof trap === "string" && trap.trim() !== "";
}

export function parseCreateGroup(body: unknown): ParseResult<CreateGroupData> {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Solicitud inválida." };

  const groupName = asString(record.groupName).trim();
  if (groupName.length < 1) return { ok: false, error: "Escribí el nombre del grupo." };
  if (groupName.length > LIMITS.groupName) {
    return { ok: false, error: `El nombre del grupo puede tener hasta ${LIMITS.groupName} caracteres.` };
  }

  const size = record.size;
  if (
    typeof size !== "number" ||
    !Number.isInteger(size) ||
    size < LIMITS.minSize ||
    size > LIMITS.maxSize
  ) {
    return {
      ok: false,
      error: `La cantidad de participantes debe ser entre ${LIMITS.minSize} y ${LIMITS.maxSize}.`,
    };
  }

  const name = parseName(record.name);
  if (!name.ok) return name;

  const whatsapp = parseWhatsapp(record.whatsapp);
  if (!whatsapp.ok) return whatsapp;

  const pin = parsePin(record.pin);
  if (!pin.ok) return pin;

  const pinConfirm = parsePinConfirm(record.pinConfirm, pin.value);
  if (!pinConfirm.ok) return pinConfirm;

  const gifts = parseGifts(record.gifts);
  if (!gifts.ok) return gifts;

  return {
    ok: true,
    value: {
      groupName,
      size,
      name: name.value,
      whatsapp: whatsapp.value,
      pin: pin.value,
      gifts: gifts.value,
    },
  };
}

export function parseJoin(body: unknown): ParseResult<JoinData> {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Solicitud inválida." };

  const name = parseName(record.name);
  if (!name.ok) return name;

  const whatsapp = parseWhatsapp(record.whatsapp);
  if (!whatsapp.ok) return whatsapp;

  const pin = parsePin(record.pin);
  if (!pin.ok) return pin;

  const pinConfirm = parsePinConfirm(record.pinConfirm, pin.value);
  if (!pinConfirm.ok) return pinConfirm;

  const gifts = parseGifts(record.gifts);
  if (!gifts.ok) return gifts;

  return {
    ok: true,
    value: {
      name: name.value,
      whatsapp: whatsapp.value,
      pin: pin.value,
      gifts: gifts.value,
    },
  };
}

export function parseLogin(body: unknown): ParseResult<LoginData> {
  const record = asRecord(body);
  if (!record) return { ok: false, error: "Datos incorrectos." };

  const whatsapp = parseWhatsapp(record.whatsapp);
  const pin = asString(record.pin).trim();

  if (!whatsapp.ok || !isValidPin(pin)) {
    return { ok: false, error: "Datos incorrectos." };
  }

  return { ok: true, value: { whatsapp: whatsapp.value, pin } };
}
