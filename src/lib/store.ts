import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { getDataDir } from "./env";
import type { Group } from "./types";

const GROUPS_SUBDIR = "groups";
const GROUP_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export function isValidGroupId(id: string): boolean {
  return GROUP_ID_RE.test(id);
}

function groupsDir(): string {
  return join(getDataDir(), GROUPS_SUBDIR);
}

function groupPath(id: string): string {
  return join(groupsDir(), `${id}.json`);
}

/** Exclusión mutua por grupo en memoria (una sola instancia). */
const locks = new Map<string, Promise<void>>();

/**
 * Ejecuta `task` de forma serializada para un mismo `groupId`. Tareas de grupos
 * distintos no se bloquean entre sí. Los errores de `task` se propagan al caller.
 */
export function withGroupLock<T>(groupId: string, task: () => Promise<T>): Promise<T> {
  const previous = locks.get(groupId) ?? Promise.resolve();
  const run = previous.then(() => task());
  const settled = run.then(
    () => undefined,
    () => undefined,
  );
  locks.set(groupId, settled);
  settled.then(() => {
    if (locks.get(groupId) === settled) {
      locks.delete(groupId);
    }
  });
  return run;
}

/** Lee el grupo desde disco. Devuelve null si no existe o el id no es válido. */
export async function readGroup(id: string): Promise<Group | null> {
  if (!isValidGroupId(id)) return null;
  try {
    const raw = await readFile(groupPath(id), "utf8");
    return JSON.parse(raw) as Group;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Escribe el grupo de forma atómica (archivo temporal + rename). */
export async function writeGroup(group: Group): Promise<void> {
  if (!isValidGroupId(group.id)) {
    throw new Error("groupId inválido");
  }
  await mkdir(groupsDir(), { recursive: true });
  const target = groupPath(group.id);
  const tmp = `${target}.${randomUUID()}.tmp`;
  await writeFile(tmp, JSON.stringify(group, null, 2), "utf8");
  await rename(tmp, target);
}

/**
 * Actualiza un grupo bajo su mutex: lee, aplica `mutator` y persiste.
 * Si el grupo no existe devuelve null. Si `mutator` lanza, no se persiste nada.
 */
export async function updateGroup<T>(
  id: string,
  mutator: (group: Group) => T | Promise<T>,
): Promise<{ group: Group; result: T } | null> {
  return withGroupLock(id, async () => {
    const group = await readGroup(id);
    if (!group) return null;
    const result = await mutator(group);
    await writeGroup(group);
    return { group, result };
  });
}
