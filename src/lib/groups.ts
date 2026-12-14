import { drawAssignments } from "./draw";
import { newGroupId, newParticipantId } from "./ids";
import { normalizeWhatsapp } from "./phone";
import {
  hashPin,
  isLocked,
  registerFailedAttempt,
  resetAttempts,
  verifyPin,
} from "./pin";
import { readGroup, updateGroup, withGroupLock, writeGroup } from "./store";
import type { Group, Participant, PublicGroup } from "./types";

export interface RecipientView {
  name: string;
  gifts: string[];
}

export interface CreateGroupParams {
  groupName: string;
  size: number;
  name: string;
  whatsapp: string;
  pin: string;
  gifts: string[];
}

export interface JoinParams {
  name: string;
  whatsapp: string;
  pin: string;
  gifts: string[];
}

export type JoinOutcome =
  | { ok: true; group: Group; participantId: string; drawn: boolean; receiver?: RecipientView }
  | { ok: false; error: "not-found" | "closed" | "full" | "duplicate-whatsapp" | "invalid" };

export type LoginOutcome =
  | { ok: true; participantId: string }
  | { ok: false; error: "invalid" | "locked"; retryAfterSeconds?: number };

export type ResultOutcome =
  | { status: "ok"; receiver: RecipientView }
  | { status: "not-drawn" }
  | { status: "not-found" };

/** Devuelve sólo datos públicos de un grupo (sin WhatsApp, claves, regalos ni asignaciones). */
export function toPublicGroup(group: Group): PublicGroup {
  return {
    id: group.id,
    name: group.name,
    size: group.size,
    status: group.status,
    createdAt: group.createdAt,
    drawnAt: group.drawnAt,
    registeredCount: group.participants.length,
    participants: group.participants.map((participant) => ({ name: participant.name })),
  };
}

function receiverView(participant: Participant): RecipientView {
  return { name: participant.name, gifts: participant.gifts };
}

export async function createGroup(params: CreateGroupParams): Promise<Group> {
  const whatsapp = normalizeWhatsapp(params.whatsapp);
  if (!whatsapp) throw new Error("WhatsApp inválido");

  const pin = await hashPin(params.pin);
  const now = new Date().toISOString();

  const group: Group = {
    id: newGroupId(),
    name: params.groupName,
    size: params.size,
    status: "open",
    createdAt: now,
    drawnAt: null,
    participants: [
      {
        id: newParticipantId(),
        name: params.name,
        whatsapp,
        pin,
        failedAttempts: 0,
        lockedUntil: null,
        gifts: params.gifts,
        joinedAt: now,
        receiverId: null,
      },
    ],
  };

  await withGroupLock(group.id, async () => {
    await writeGroup(group);
  });

  return group;
}

export async function getPublicGroup(id: string): Promise<PublicGroup | null> {
  const group = await readGroup(id);
  return group ? toPublicGroup(group) : null;
}

export async function joinGroup(id: string, params: JoinParams): Promise<JoinOutcome> {
  const whatsapp = normalizeWhatsapp(params.whatsapp);
  if (!whatsapp) return { ok: false, error: "invalid" };

  const pin = await hashPin(params.pin);
  const now = new Date().toISOString();

  const updated = await updateGroup(id, (group) => {
    if (group.status !== "open") {
      return { ok: false, error: "closed" } satisfies JoinOutcome;
    }
    if (group.participants.length >= group.size) {
      return { ok: false, error: "full" } satisfies JoinOutcome;
    }
    if (group.participants.some((participant) => participant.whatsapp === whatsapp)) {
      return { ok: false, error: "duplicate-whatsapp" } satisfies JoinOutcome;
    }

    const participant: Participant = {
      id: newParticipantId(),
      name: params.name,
      whatsapp,
      pin,
      failedAttempts: 0,
      lockedUntil: null,
      gifts: params.gifts,
      joinedAt: now,
      receiverId: null,
    };
    group.participants.push(participant);

    let receiver: RecipientView | undefined;
    let drawn = false;

    if (group.participants.length === group.size) {
      const assignments = drawAssignments(group.participants.map((p) => p.id));
      const byId = new Map(group.participants.map((p) => [p.id, p] as const));
      for (const assignment of assignments) {
        const giver = byId.get(assignment.giverId);
        if (giver) giver.receiverId = assignment.receiverId;
      }
      group.status = "drawn";
      group.drawnAt = now;
      drawn = true;

      const mine = byId.get(participant.id);
      const received = mine?.receiverId ? byId.get(mine.receiverId) : undefined;
      if (received) receiver = receiverView(received);
    }

    return { ok: true, group, participantId: participant.id, drawn, receiver } satisfies JoinOutcome;
  });

  if (!updated) return { ok: false, error: "not-found" };
  return updated.result;
}

export async function loginGroup(
  id: string,
  whatsappRaw: string,
  pin: string,
  now = Date.now(),
): Promise<LoginOutcome> {
  const whatsapp = normalizeWhatsapp(whatsappRaw);
  if (!whatsapp) return { ok: false, error: "invalid" };

  const updated = await updateGroup(id, async (group) => {
    const participant = group.participants.find((p) => p.whatsapp === whatsapp);
    if (!participant) {
      return { ok: false, error: "invalid" } satisfies LoginOutcome;
    }

    if (isLocked(participant, now)) {
      const retryAfterSeconds = participant.lockedUntil
        ? Math.max(0, Math.ceil((new Date(participant.lockedUntil).getTime() - now) / 1000))
        : undefined;
      return { ok: false, error: "locked", retryAfterSeconds } satisfies LoginOutcome;
    }

    // Si el bloqueo ya expiró, se limpia antes de verificar.
    if (participant.lockedUntil) {
      resetAttempts(participant);
    }

    const valid = await verifyPin(pin, participant.pin);
    if (!valid) {
      registerFailedAttempt(participant, now);
      return { ok: false, error: "invalid" } satisfies LoginOutcome;
    }

    resetAttempts(participant);
    return { ok: true, participantId: participant.id } satisfies LoginOutcome;
  });

  if (!updated) return { ok: false, error: "invalid" };
  return updated.result;
}

export async function getParticipantResult(
  groupId: string,
  participantId: string,
): Promise<ResultOutcome> {
  const group = await readGroup(groupId);
  if (!group) return { status: "not-found" };

  const participant = group.participants.find((p) => p.id === participantId);
  if (!participant) return { status: "not-found" };

  if (group.status !== "drawn") return { status: "not-drawn" };

  const receiver = participant.receiverId
    ? group.participants.find((p) => p.id === participant.receiverId)
    : undefined;
  if (!receiver) return { status: "not-found" };

  return { status: "ok", receiver: receiverView(receiver) };
}
