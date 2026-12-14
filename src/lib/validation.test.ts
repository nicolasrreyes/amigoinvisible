import { describe, expect, it } from "vitest";
import { isHoneypot, parseCreateGroup, parseJoin, parseLogin } from "./validation";

const base = {
  groupName: "Familia",
  size: 4,
  name: "Ana",
  whatsapp: "02271-15-123456",
  pin: "1234",
  pinConfirm: "1234",
  gifts: ["libro"],
};

describe("parseCreateGroup", () => {
  it("acepta una entrada válida y normaliza WhatsApp", () => {
    const result = parseCreateGroup(base);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.whatsapp).toBe("5492271123456");
      expect(result.value.size).toBe(4);
    }
  });

  it("rechaza tamaño fuera de rango", () => {
    expect(parseCreateGroup({ ...base, size: 2 }).ok).toBe(false);
    expect(parseCreateGroup({ ...base, size: 11 }).ok).toBe(false);
    expect(parseCreateGroup({ ...base, size: "4" }).ok).toBe(false);
  });

  it("rechaza claves que no coinciden", () => {
    const result = parseCreateGroup({ ...base, pinConfirm: "9999" });
    expect(result.ok).toBe(false);
  });

  it("rechaza clave que no tiene 4 dígitos", () => {
    expect(parseCreateGroup({ ...base, pin: "12" }).ok).toBe(false);
    expect(parseCreateGroup({ ...base, pinConfirm: "12" }).ok).toBe(false);
  });

  it("rechaza regalos vacíos o de más", () => {
    expect(parseCreateGroup({ ...base, gifts: [] }).ok).toBe(false);
    expect(parseCreateGroup({ ...base, gifts: ["", "  "] }).ok).toBe(false);
    expect(parseCreateGroup({ ...base, gifts: ["a", "b", "c", "d"] }).ok).toBe(false);
  });

  it("rechaza nombres y grupos demasiado largos", () => {
    expect(parseCreateGroup({ ...base, name: "x".repeat(41) }).ok).toBe(false);
    expect(parseCreateGroup({ ...base, groupName: "x".repeat(51) }).ok).toBe(false);
  });

  it("rechaza WhatsApp inválido", () => {
    expect(parseCreateGroup({ ...base, whatsapp: "123" }).ok).toBe(false);
  });
});

describe("parseJoin y parseLogin", () => {
  it("parseJoin normaliza y valida", () => {
    const result = parseJoin({
      name: "Beto",
      whatsapp: "02271-15-223344",
      pin: "4321",
      pinConfirm: "4321",
      gifts: ["taza"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.whatsapp).toBe("5492271223344");
  });

  it("parseLogin devuelve error genérico ante datos inválidos", () => {
    const result = parseLogin({ whatsapp: "123", pin: "abcd" });
    expect(result).toEqual({ ok: false, error: "Datos incorrectos." });
  });
});

describe("isHoneypot", () => {
  it("detecta el campo trampa completado", () => {
    expect(isHoneypot({ website: "http://spam" })).toBe(true);
    expect(isHoneypot({ website: "   " })).toBe(false);
    expect(isHoneypot({})).toBe(false);
    expect(isHoneypot("no-es-objeto")).toBe(false);
  });
});
