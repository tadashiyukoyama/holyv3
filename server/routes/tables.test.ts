import { describe, expect, it, vi } from "vitest";
import { requirePermission } from "../auth/permissions";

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

describe("tables route authorization", () => {
  it("requires tables:read for list and detail views", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requirePermission("tables:read")(createMockReq() as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });
    expect(unauthenticatedNext).not.toHaveBeenCalled();

    const supportRes = createMockRes();
    const supportNext = vi.fn();
    requirePermission("tables:read")(createMockReq("support") as never, supportRes as never, supportNext);
    expect(supportRes.statusCode).toBe(200);
    expect(supportNext).toHaveBeenCalledTimes(1);
  });

  it("requires tables:write for table creation and common edits", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requirePermission("tables:write")(createMockReq() as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });

    const viewerRes = createMockRes();
    const viewerNext = vi.fn();
    requirePermission("tables:write")(createMockReq("viewer") as never, viewerRes as never, viewerNext);
    expect(viewerRes.statusCode).toBe(403);
    expect(viewerRes.body).toEqual({ error: "forbidden" });

    const managerRes = createMockRes();
    const managerNext = vi.fn();
    requirePermission("tables:write")(createMockReq("manager") as never, managerRes as never, managerNext);
    expect(managerRes.statusCode).toBe(200);
    expect(managerNext).toHaveBeenCalledTimes(1);
  });

  it("requires tables:dangerous for move, merge, split, vacate and delete", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requirePermission("tables:dangerous")(createMockReq() as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });

    const attendantRes = createMockRes();
    const attendantNext = vi.fn();
    requirePermission("tables:dangerous")(createMockReq("attendant") as never, attendantRes as never, attendantNext);
    expect(attendantRes.statusCode).toBe(403);
    expect(attendantRes.body).toEqual({ error: "forbidden" });

    const adminRes = createMockRes();
    const adminNext = vi.fn();
    requirePermission("tables:dangerous")(createMockReq("admin") as never, adminRes as never, adminNext);
    expect(adminRes.statusCode).toBe(200);
    expect(adminNext).toHaveBeenCalledTimes(1);
  });
});
