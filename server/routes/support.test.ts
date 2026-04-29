import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL ||= "mysql://user:pass@localhost:3306/test";
  return {};
});

import { requireSupportExecute, requireSupportRead } from "./support";

type RouteRole = "admin" | "manager" | "attendant" | "support" | "viewer";

function createMockReq(role?: RouteRole) {
  return {
    user: role ? { id: "user-1", email: "user@example.com", role } : undefined,
  };
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null as unknown,
    json(payload: unknown) {
      res.body = payload;
      return res;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
  };

  return res;
}

describe("support route authorization", () => {
  it("requires support:read for diagnostics endpoints", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requireSupportRead(createMockReq() as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });
    expect(unauthenticatedNext).not.toHaveBeenCalled();

    const viewerRes = createMockRes();
    const viewerNext = vi.fn();
    requireSupportRead(createMockReq("viewer") as never, viewerRes as never, viewerNext);
    expect(viewerRes.statusCode).toBe(403);
    expect(viewerRes.body).toEqual({ error: "forbidden" });

    const supportRes = createMockRes();
    const supportNext = vi.fn();
    requireSupportRead(createMockReq("support") as never, supportRes as never, supportNext);
    expect(supportRes.statusCode).toBe(200);
    expect(supportNext).toHaveBeenCalledTimes(1);
  });

  it("requires support:execute for operational support actions", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requireSupportExecute(createMockReq() as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });

    const viewerRes = createMockRes();
    const viewerNext = vi.fn();
    requireSupportExecute(createMockReq("viewer") as never, viewerRes as never, viewerNext);
    expect(viewerRes.statusCode).toBe(403);
    expect(viewerRes.body).toEqual({ error: "forbidden" });

    const supportRes = createMockRes();
    const supportNext = vi.fn();
    requireSupportExecute(createMockReq("support") as never, supportRes as never, supportNext);
    expect(supportRes.statusCode).toBe(200);
    expect(supportNext).toHaveBeenCalledTimes(1);
  });
});
