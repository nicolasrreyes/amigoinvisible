import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readGroup, updateGroup, writeGroup } from "./store";
import type { Group, Participant } from "./types";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "regalo-amigo-"));
  process.env.DATA_DIR = dir;
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
  delete process.env.DATA_DIR;
});

function makeParticipant(id: string, name: string): Participant {
  return {
    id,
    name,
    whatsapp: "5492271123456",
    pin: { salt: "s", hash: "h" },
    failedAttempts: 0,
    lockedUntil: null,
    gifts: ["algo"],
    joinedAt: new Date().toISOString(),
    receiverId: null,
  };
}

function makeGroup(id: string): Group {
  return {
    id,
    name: "Familia",
    size: 3,
    status: "open",
    createdAt: new Date().toISOString(),
    drawnAt: null,
    participants: [makeParticipant("p1", "Ana")],
  };
}

describe("store", () => {
  it("escribe y lee un grupo", async () => {
    const group = makeGroup("GrupoValido123");
    await writeGroup(group);
    const read = await readGroup("GrupoValido123");
    expect(read).toEqual(group);
  });

  it("devuelve null para un grupo inexistente", async () => {
    expect(await readGroup("NoExiste1234")).toBeNull();
  });

  it("devuelve null para un id inválido (sin tocar el disco)", async () => {
    expect(await readGroup("../../etc/passwd")).toBeNull();
  });

  it("serializa dos actualizaciones simultáneas sin perder datos", async () => {
    const id = "Concurrente123";
    await writeGroup(makeGroup(id));

    const add = (pid: string, name: string) =>
      updateGroup(id, (group) => {
        group.participants.push(makeParticipant(pid, name));
      });

    await Promise.all([add("p2", "Beto"), add("p3", "Caro")]);

    const final = await readGroup(id);
    expect(final?.participants.map((p) => p.name).sort()).toEqual(["Ana", "Beto", "Caro"]);
  });

  it("no persiste si el mutator lanza", async () => {
    const id = "Fallido12345";
    await writeGroup(makeGroup(id));

    await expect(
      updateGroup(id, (group) => {
        group.participants.push(makeParticipant("p2", "Beto"));
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");

    const final = await readGroup(id);
    expect(final?.participants.map((p) => p.name)).toEqual(["Ana"]);
  });
});
