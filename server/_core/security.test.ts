import { describe, expect, it, vi } from "vitest";
import { createRateLimiter, getAllowedSocketOrigins } from "./security";
import type { Request, Response } from "express";

function createMockReq(overrides: Partial<Request> = {}) {
  return {
    headers: {},
    ip: "127.0.0.1",
    protocol: "https",
    secure: true,
    socket: { remoteAddress: "127.0.0.1" },
    user: null,
    get(name: string) {
      const value = this.headers[name.toLowerCase() as keyof typeof this.headers];
      return Array.isArray(value) ? value[0] : value;
    },
    ...overrides,
  } as Request;
}

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    json: vi.fn(),
    setHeader(name: string, value: string) {
      res.headers[name.toLowerCase()] = value;
      return res;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
  } as unknown as Response & {
    headers: Record<string, string>;
    statusCode: number;
  };

  return res;
}

describe("security helpers", () => {
  it("normalizes allowed socket origins from env", () => {
    const original = process.env.PUBLIC_ORIGINS;
    process.env.PUBLIC_ORIGINS = " https://one.example.com , http://localhost:9000 ";

    const origins = getAllowedSocketOrigins();

    expect(origins).toContain("https://one.example.com");
    expect(origins).toContain("http://localhost:9000");
    expect(origins).toContain("https://holywaterbeer.com");
    expect(origins).toContain("https://www.holywaterbeer.com");

    process.env.PUBLIC_ORIGINS = original;
  });

  it("rate limits repeated requests within the same window", () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      max: 1,
      keyPrefix: "security_test",
      label: "security_test",
    });

    const req = createMockReq({
      headers: {
        "x-forwarded-for": "203.0.113.10",
      },
    });

    const res1 = createMockRes();
    const next1 = vi.fn();
    limiter(req, res1, next1);
    expect(next1).toHaveBeenCalledTimes(1);
    expect(res1.statusCode).toBe(200);

    const res2 = createMockRes();
    const next2 = vi.fn();
    limiter(req, res2, next2);
    expect(next2).not.toHaveBeenCalled();
    expect(res2.statusCode).toBe(429);
    expect(res2.headers["retry-after"]).toBeDefined();
    expect(res2.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: "rate_limited",
        scope: "security_test",
      })
    );
  });
});

