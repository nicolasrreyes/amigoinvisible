const DEFAULT_DATA_DIR = "./data";
const DEFAULT_BASE_URL = "http://localhost:4321";

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.trim() === "") {
    throw new Error("Falta la variable de entorno SESSION_SECRET.");
  }
  return secret;
}

export function getDataDir(): string {
  return process.env.DATA_DIR?.trim() || DEFAULT_DATA_DIR;
}

export function getPublicBaseUrl(): string {
  const raw = process.env.PUBLIC_BASE_URL?.trim();
  if (!raw) return DEFAULT_BASE_URL;
  return raw.replace(/\/+$/, "");
}
