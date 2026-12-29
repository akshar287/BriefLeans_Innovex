import { describe, expect, it } from "vitest";
import { InMemoryRateLimiter, getClientIp } from "./rate-limit";

describe("InMemoryRateLimiter", () => {
  it("allows requests up to the limit and blocks after", () => {
    const limiter = new InMemoryRateLimiter({ windowMs: 10_000, maxRequests: 2 });
    const now = 1_000;

    expect(limiter.check("1.2.3.4", now).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", now + 100).allowed).toBe(true);

    const blocked = limiter.check("1.2.3.4", now + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    expect(limiter.check("5.6.7.8", now + 200).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", now + 10_001).allowed).toBe(true);
  });

  it("extracts client IP from x-forwarded-for or x-real-ip", () => {
    const req1 = new Request("http://localhost/api/analyze", {
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
    });
    expect(getClientIp(req1)).toBe("203.0.113.10");

    const req2 = new Request("http://localhost/api/analyze", {
      headers: { "x-real-ip": "198.51.100.7" },
    });
    expect(getClientIp(req2)).toBe("198.51.100.7");

    const req3 = new Request("http://localhost/api/analyze");
    expect(getClientIp(req3)).toBe("unknown");
  });
});
