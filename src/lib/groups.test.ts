import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createGroup,
  getParticipantResult,
  getPublicGroup,
  joinGroup,
  loginGroup,
  toPublicGroup,
} from "./groups";
import { readGroup } from "./store";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "regalo-amigo-groups-"));
  process.env.DATA_DIR = dir;
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});

const WA = {
  ana: "02271-15-123456",
  beto: "02271-15-223344",
  caro: "02271-15-334455",
  dario: "02271-15-445566",
};

async function createFourGroup() {
  return createGroup({
    groupName: "Familia",
    size: 4,
    name: "Ana",
    whatsapp: WA.ana,
    pin: "1111",
    gifts: ["regalo-secreto-de-ana"],
  });
}

describe("flujo completo", () => {
  it("sortea al completar el cupo y niega nuevos registros", async () => {
    const group = await createFourGroup();
    expect(await getPublicGroup(group.id)).toMatchObject({ status: "open", registeredCount: 1 });

    const mid = await getParticipantResult(group.id, group.participants[0]!.id);
    expect(mid.status).toBe("not-drawn");

    const j2 = await joinGroup(group.id, {
      name: "Beto",
      whatsapp: WA.beto,
      pin: "2222",
      gifts: ["regalo-secreto-de-beto"],
    });
    expect(j2.ok && j2.drawn).toBe(false);

    const j3 = await joinGroup(group.id, {
      name: "Caro",
      whatsapp: WA.caro,
      pin: "3333",
      gifts: ["regalo-secreto-de-caro"],
    });
    expect(j3.ok && j3.drawn).toBe(false);

    const j4 = await joinGroup(group.id, {
      name: "Dario",
      whatsapp: WA.dario,
      pin: "4444",
      gifts: ["regalo-secreto-de-dario"],
    });
    expect(j4.ok).toBe(true);
    if (!j4.ok) return;
    expect(j4.drawn).toBe(true);
    expect(j4.receiver?.name).toBeTruthy();

    const pub = await getPublicGroup(group.id);
    expect(pub?.status).toBe("drawn");

    const rejected = await joinGroup(group.id, {
      name: "Eva",
      whatsapp: "02271-15-556677",
      pin: "5555",
      gifts: ["x"],
    });
    expect(rejected).toEqual({ ok: false, error: "closed" });
  });

  it("cada participante ve sólo su propio receptor y sus regalos", async () => {
    const group = await createFourGroup();
    await joinGroup(group.id, { name: "Beto", whatsapp: WA.beto, pin: "2222", gifts: ["beto"] });
    await joinGroup(group.id, { name: "Caro", whatsapp: WA.caro, pin: "3333", gifts: ["caro"] });
    await joinGroup(group.id, { name: "Dario", whatsapp: WA.dario, pin: "4444", gifts: ["dario"] });

    const stored = await readGroup(group.id);
    expect(stored?.status).toBe("drawn");

    for (const participant of stored!.participants) {
      const result = await getParticipantResult(group.id, participant.id);
      expect(result.status).toBe("ok");
      if (result.status !== "ok") continue;
      const receiver = stored!.participants.find((p) => p.name === result.receiver.name);
      expect(receiver?.id).toBe(participant.receiverId);
      expect(participant.receiverId).not.toBe(participant.id);
      expect(result.receiver.gifts).toEqual(receiver?.gifts);
    }
  });

  it("rechaza WhatsApp duplicado (normalizado)", async () => {
    const group = await createFourGroup();
    const dup = await joinGroup(group.id, {
      name: "Ana de nuevo",
      whatsapp: "+54 9 2271 123456",
      pin: "9999",
      gifts: ["x"],
    });
    expect(dup).toEqual({ ok: false, error: "duplicate-whatsapp" });
  });
});

describe("login", () => {
  it("ingresa con teléfono + clave y rechaza clave incorrecta", async () => {
    const group = await createFourGroup();
    const ok = await loginGroup(group.id, WA.ana, "1111");
    expect(ok.ok).toBe(true);

    const bad = await loginGroup(group.id, WA.ana, "0000");
    expect(bad).toEqual({ ok: false, error: "invalid" });
  });

  it("responde igual para teléfono inexistente y clave incorrecta", async () => {
    const group = await createFourGroup();
    const inexistente = await loginGroup(group.id, "02271-15-999999", "1111");
    const malaClave = await loginGroup(group.id, WA.ana, "0000");
    expect(inexistente).toEqual({ ok: false, error: "invalid" });
    expect(malaClave).toEqual({ ok: false, error: "invalid" });
  });

  it("bloquea tras 5 intentos fallidos y no deja entrar con la clave correcta", async () => {
    const group = await createFourGroup();
    for (let i = 0; i < 5; i++) {
      const r = await loginGroup(group.id, WA.ana, "0000");
      expect(r).toEqual({ ok: false, error: "invalid" });
    }
    const locked = await loginGroup(group.id, WA.ana, "1111");
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.error).toBe("locked");
  });
});

describe("privacidad", () => {
  it("los datos públicos no exponen WhatsApp, claves, regalos ajenos ni asignaciones", async () => {
    const group = await createFourGroup();
    const pub = toPublicGroup(group);
    const serialized = JSON.stringify(pub);

    expect(serialized).not.toContain("5492271");
    expect(serialized).not.toContain("regalo-secreto-de-ana");
    expect(serialized).not.toContain("pin");
    expect(serialized).not.toContain("receiverId");
    expect(serialized).not.toContain("whatsapp");
    expect(pub.participants[0]).toEqual({ name: "Ana" });
    expect(Object.keys(pub.participants[0]!)).toEqual(["name"]);
  });

  it("el id de grupo no es adivinable (≥ 12 caracteres base64url)", async () => {
    const group = await createFourGroup();
    expect(group.id).toMatch(/^[A-Za-z0-9_-]{12,}$/);
  });
});
