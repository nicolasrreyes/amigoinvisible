import { randomInt } from "node:crypto";

export interface Assignment {
  giverId: string;
  receiverId: string;
}

const MAX_ATTEMPTS = 100_000;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const a = copy[i] as T;
    const b = copy[j] as T;
    copy[i] = b;
    copy[j] = a;
  }
  return copy;
}

/**
 * Genera las asignaciones del amigo invisible: cada participante regala a otro
 * distinto (derangement), usando Fisher-Yates con `crypto.randomInt`.
 * Devuelve una lista `giverId → receiverId`.
 */
export function drawAssignments(ids: string[]): Assignment[] {
  if (ids.length < 3) {
    throw new Error("Se necesitan al menos 3 participantes para sortear.");
  }
  if (new Set(ids).size !== ids.length) {
    throw new Error("Hay participantes duplicados.");
  }

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const receivers = shuffle(ids);
    const isDerangement = receivers.every((receiver, index) => receiver !== ids[index]);
    if (isDerangement) {
      return ids.map((giverId, index) => ({
        giverId,
        receiverId: receivers[index] as string,
      }));
    }
  }

  throw new Error("No se pudo generar un sorteo válido.");
}
