import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL ||= "mysql://user:pass@localhost:3306/test";
  return {};
});

import { requireMaintenanceAdmin } from "./maintenance";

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

describe("maintenance route authorization", () => {
  it("requires maintenance:admin for cleanup actions", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requireMaintenanceAdmin(createMockReq() as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });
    expect(unauthenticatedNext).not.toHaveBeenCalled();

    const managerRes = createMockRes();
    const managerNext = vi.fn();
    requireMaintenanceAdmin(createMockReq("manager") as never, managerRes as never, managerNext);
    expect(managerRes.statusCode).toBe(403);
    expect(managerRes.body).toEqual({ error: "forbidden" });

    const adminRes = createMockRes();
    const adminNext = vi.fn();
    requireMaintenanceAdmin(createMockReq("admin") as never, adminRes as never, adminNext);
    expect(adminRes.statusCode).toBe(200);
    expect(adminNext).toHaveBeenCalledTimes(1);
  });
});
