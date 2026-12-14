import { describe, expect, it } from "vitest";
import { drawAssignments } from "./draw";

describe("drawAssignments", () => {
  it("genera asignaciones válidas para N=3", () => {
    const ids = ["a", "b", "c"];
    const result = drawAssignments(ids);
    expect(result).toHaveLength(3);
    const givers = result.map((r) => r.giverId).sort();
    const receivers = result.map((r) => r.receiverId).sort();
    expect(givers).toEqual([...ids].sort());
    expect(receivers).toEqual([...ids].sort());
    for (const { giverId, receiverId } of result) {
      expect(giverId).not.toBe(receiverId);
    }
  });

  it("genera asignaciones válidas para N=10", () => {
    const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const result = drawAssignments(ids);
    expect(result).toHaveLength(10);
    expect(new Set(result.map((r) => r.receiverId)).size).toBe(10);
    for (const { giverId, receiverId } of result) {
      expect(giverId).not.toBe(receiverId);
    }
  });

  it("no se autoasigna en 1000 sorteos (N=3 a N=10)", () => {
    for (let n = 3; n <= 10; n++) {
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      for (let round = 0; round < 1000; round++) {
        const result = drawAssignments(ids);
        for (const { giverId, receiverId } of result) {
          expect(giverId).not.toBe(receiverId);
        }
        // Es una permutación completa: cada receptor aparece exactamente una vez.
        expect(new Set(result.map((r) => r.receiverId)).size).toBe(n);
      }
    }
  });

  it("rechaza menos de 3 participantes", () => {
    expect(() => drawAssignments(["a", "b"])).toThrow();
  });

  it("rechaza ids duplicados", () => {
    expect(() => drawAssignments(["a", "a", "b"])).toThrow();
  });
});
