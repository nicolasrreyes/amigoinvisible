// Uso: node scripts/reset-pin.mjs <groupId> <whatsapp> <nuevaClave>
// Resetea la clave de un participante y limpia sus intentos fallidos.
import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes, scryptSync } from "node:crypto";

const GROUP_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

function fail(message) {
  console.error(`[reset-pin] ${message}`);
  process.exit(1);
}

function normalizeWhatsapp(input) {
  if (typeof input !== "string") return null;
  let digits = input.replace(/\D/g, "");
  if (digits.length === 0) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  let national;
  if (digits.startsWith("54")) {
    national = digits.slice(2);
    if (national.startsWith("9")) national = national.slice(1);
  } else {
    national = digits;
  }
  national = national.replace(/^0+/, "");
  if (national.length === 12) {
    const idx = national.indexOf("15");
    if (idx !== -1) {
      national = national.slice(0, idx) + national.slice(idx + 2);
    }
  }
  if (national.length !== 10) return null;
  return `549${national}`;
}

function hashPin(pin) {
  const salt = randomBytes(16).toString("base64");
  const hash = scryptSync(pin, salt, 32).toString("base64");
  return { salt, hash };
}

const [groupId, whatsappRaw, nuevaClave] = process.argv.slice(2);

if (!groupId || !whatsappRaw || !nuevaClave) {
  fail("Uso: node scripts/reset-pin.mjs <groupId> <whatsapp> <nuevaClave>");
}
if (!GROUP_ID_RE.test(groupId)) {
  fail("groupId inválido.");
}
if (!/^\d{4}$/.test(nuevaClave)) {
  fail("La nueva clave debe tener exactamente 4 dígitos.");
}

const whatsapp = normalizeWhatsapp(whatsappRaw);
if (!whatsapp) {
  fail("WhatsApp inválido.");
}

const dataDir = process.env.DATA_DIR?.trim() || "./data";
const filePath = join(dataDir, "groups", `${groupId}.json`);

let group;
try {
  group = JSON.parse(await readFile(filePath, "utf8"));
} catch (error) {
  if (error?.code === "ENOENT") fail("No se encontró el grupo indicado.");
  fail("No se pudo leer el archivo del grupo.");
}

const participant = Array.isArray(group?.participants)
  ? group.participants.find((p) => p.whatsapp === whatsapp)
  : undefined;

if (!participant) {
  fail("No hay ningún participante con ese WhatsApp en el grupo.");
}

participant.pin = hashPin(nuevaClave);
participant.failedAttempts = 0;
participant.lockedUntil = null;

const tmp = `${filePath}.${Date.now()}.tmp`;
await writeFile(tmp, JSON.stringify(group, null, 2), "utf8");
await rename(tmp, filePath);

console.log("[reset-pin] Clave actualizada y bloqueo limpiado correctamente.");
