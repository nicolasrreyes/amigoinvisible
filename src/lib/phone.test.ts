import { describe, expect, it } from "vitest";
import { normalizeWhatsapp } from "./phone";

describe("normalizeWhatsapp", () => {
  it.each([
    ["2271 123456", "5492271123456"],
    ["02271-15-123456", "5492271123456"],
    ["+54 9 2271 123456", "5492271123456"],
    ["5492271123456", "5492271123456"],
    ["02271 123456", "5492271123456"],
    ["11 15 1234 5678", "5491112345678"],
    ["011 1234-5678", "5491112345678"],
    ["+54 11 1234 5678", "5491112345678"],
  ])("normaliza %s → %s", (input, expected) => {
    expect(normalizeWhatsapp(input)).toBe(expected);
  });

  it.each([[""], ["abc"], ["12345"], ["54 9 11 123"]])(
    "rechaza entrada inválida %s",
    (input) => {
      expect(normalizeWhatsapp(input)).toBeNull();
    },
  );

  it("produce el mismo valor para distintas formas del mismo número", () => {
    const a = normalizeWhatsapp("02271-15-123456");
    const b = normalizeWhatsapp("+54 9 2271 123456");
    expect(a).toBe(b);
  });
});
