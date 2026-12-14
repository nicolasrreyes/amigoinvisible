// Arranque del servidor en producción: valida variables obligatorias antes de
// levantar la app. Si falta SESSION_SECRET, la app no arranca.
const required = ["SESSION_SECRET"];
const missing = required.filter((key) => !process.env[key] || process.env[key].trim() === "");

if (missing.length > 0) {
  console.error(
    `[amigo-invisible] Falta la variable de entorno obligatoria: ${missing.join(", ")}. La app no arranca.`,
  );
  process.exit(1);
}

if ((process.env.SESSION_SECRET ?? "").length < 16) {
  console.error("[amigo-invisible] SESSION_SECRET debe tener al menos 16 caracteres.");
  process.exit(1);
}

await import(new URL("../dist/server/entry.mjs", import.meta.url).href);
