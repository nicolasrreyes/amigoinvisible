import { beforeEach, describe, expect, it } from "vitest";
import { getClientIp, rateLimit, resetRateLimits } from "./ratelimit";

beforeEach(() => resetRateLimits());

describe("rateLimit", () => {
  it("permite hasta el límite y luego bloquea", () => {
    const now = 1_000_000;
    for (let i = 0; i < 3; i++) {
      expect(rateLimit("ip", 3, 1000, now).allowed).toBe(true);
    }
    const blocked = rateLimit("ip", 3, 1000, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("se reinicia al pasar la ventana", () => {
    const now = 1_000_000;
    rateLimit("ip", 1, 1000, now);
    expect(rateLimit("ip", 1, 1000, now).allowed).toBe(false);
    expect(rateLimit("ip", 1, 1000, now + 1001).allowed).toBe(true);
  });

  it("separa claves distintas", () => {
    const now = 1_000_000;
    rateLimit("a", 1, 1000, now);
    expect(rateLimit("b", 1, 1000, now).allowed).toBe(true);
  });
});

describe("getClientIp", () => {
  it("usa X-Forwarded-For si está presente", () => {
    const request = new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8" } });
    expect(getClientIp(request, "socket")).toBe("1.2.3.4");
  });

  it("cae al fallback", () => {
    const request = new Request("http://x");
    expect(getClientIp(request, "socket")).toBe("socket");
  });
});
