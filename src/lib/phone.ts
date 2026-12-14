/**
 * Normaliza un WhatsApp argentino a solo dígitos en formato internacional:
 * `54` + `9` + código de área + número (sin 0 inicial ni 15).
 *
 * Acepta entradas como: `2271 123456`, `02271-15-123456`, `+54 9 2271 123456`,
 * `5492271123456`. Devuelve `null` si no es un número válido.
 */
export function normalizeWhatsapp(input: string): string | null {
  if (typeof input !== "string") return null;

  let digits = input.replace(/\D/g, "");
  if (digits.length === 0) return null;

  // Prefijo internacional de discado
  if (digits.startsWith("00")) digits = digits.slice(2);

  let national: string;
  if (digits.startsWith("54")) {
    national = digits.slice(2);
    // Móvil internacional: 54 9 <área> <número>
    if (national.startsWith("9")) national = national.slice(1);
  } else {
    national = digits;
  }

  // Quitar el 0 de trunk (diskado local)
  national = national.replace(/^0+/, "");

  // Quitar el "15" de móvil local cuando quedó el número con 12 dígitos.
  if (national.length === 12) {
    const idx = national.indexOf("15");
    if (idx !== -1) {
      national = national.slice(0, idx) + national.slice(idx + 2);
    }
  }

  // El número nacional argentino (área + abonado) tiene 10 dígitos.
  if (national.length !== 10) return null;

  return `549${national}`;
}
