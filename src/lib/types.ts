export type GroupStatus = "open" | "drawn";

export interface PinHash {
  salt: string;
  hash: string;
}

export interface Participant {
  id: string;
  name: string;
  whatsapp: string;
  pin: PinHash;
  failedAttempts: number;
  lockedUntil: string | null;
  gifts: string[];
  joinedAt: string;
  receiverId: string | null;
}

export interface Group {
  id: string;
  name: string;
  size: number;
  status: GroupStatus;
  createdAt: string;
  drawnAt: string | null;
  participants: Participant[];
}

/** Datos públicos del grupo (nunca WhatsApp, claves, regalos ni asignaciones ajenas). */
export interface PublicGroup {
  id: string;
  name: string;
  size: number;
  status: GroupStatus;
  createdAt: string;
  drawnAt: string | null;
  registeredCount: number;
  participants: { name: string }[];
}
