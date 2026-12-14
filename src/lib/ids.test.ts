import { describe, expect, it } from "vitest";
import { newGroupId, newId, newParticipantId } from "./ids";

describe("ids", () => {
  it("genera groupIds de al menos 12 caracteres base64url", () => {
    for (let i = 0; i < 100; i++) {
      const id = newGroupId();
      expect(id.length).toBeGreaterThanOrEqual(12);
      expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
    }
  });

  it("genera ids únicos", () => {
    const ids = new Set(Array.from({ length: 1000 }, () => newGroupId()));
    expect(ids.size).toBe(1000);
  });

  it("genera ids de participante", () => {
    expect(newParticipantId()).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(newId(1).length).toBeGreaterThan(0);
  });
});
