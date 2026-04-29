import { describe, expect, it, vi } from "vitest";
import {
  APP_PERMISSIONS,
  APP_ROLES,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  hasAnyPermission,
  hasPermission,
  requireAnyPermission,
  requirePermission,
  requireRole,
} from "./permissions";
import type { Request, Response } from "express";

function createMockReq(role?: string | null) {
  return {
    user: role ? { id: "user-1", email: "user@example.com", role } : undefined,
  } as Request & { user?: { id: string; email: string; role: string } };
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null as unknown,
    json: vi.fn(function json(payload: unknown) {
      res.body = payload;
      return res;
    }),
    status(code: number) {
      res.statusCode = code;
      return res;
    },
  } as Response & {
    statusCode: number;
    body: unknown;
  };

  return res;
}

describe("auth permissions", () => {
  it("declares the expected roles and permission matrix", () => {
    expect(APP_ROLES).toEqual(["admin", "manager", "attendant", "support", "viewer"]);
    expect(getPermissionsForRole("admin")).toEqual(APP_PERMISSIONS);
    expect(getPermissionsForRole("support")).toEqual(
      expect.arrayContaining(["settings:read", "messaging:read", "whatsapp:test", "support:execute"])
    );
    expect(ROLE_PERMISSIONS.viewer).toEqual(["customers:read", "reservations:read", "tables:read", "waitlist:read"]);
  });

  it("checks permissions by role", () => {
    expect(hasPermission({ role: "manager" }, "tables:dangerous")).toBe(true);
    expect(hasPermission({ role: "manager" }, "settings:write")).toBe(false);
    expect(hasPermission({ role: "support" }, "whatsapp:test")).toBe(true);
    expect(hasPermission({ role: "viewer" }, "customers:write")).toBe(false);
    expect(hasPermission({ role: "guest" }, "customers:read")).toBe(false);
    expect(hasAnyPermission({ role: "support" }, ["settings:write", "support:execute"])).toBe(true);
    expect(hasAnyPermission({ role: "viewer" }, ["settings:write", "support:execute"])).toBe(false);
  });

  it("returns 401 when permission middleware is used without auth", () => {
    const req = createMockReq();
    const res = createMockRes();
    const next = vi.fn();

    requirePermission("settings:read")(req as never, res, next);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ error: "missing_token" });
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 403 when the authenticated user lacks the permission", () => {
    const req = createMockReq("viewer");
    const res = createMockRes();
    const next = vi.fn();

    requirePermission("settings:write")(req as never, res, next);

    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ error: "forbidden" });
    expect(next).not.toHaveBeenCalled();
  });

  it("allows an authenticated user with the required permission", () => {
    const req = createMockReq("manager");
    const res = createMockRes();
    const next = vi.fn();

    requirePermission("reservations:delete")(req as never, res, next);

    expect(res.statusCode).toBe(200);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("supports any-of permission guards and role guards", () => {
    const supportReq = createMockReq("support");
    const viewerReq = createMockReq("viewer");
    const supportRes = createMockRes();
    const viewerRes = createMockRes();
    const supportNext = vi.fn();
    const viewerNext = vi.fn();

    requireAnyPermission(["whatsapp:test", "support:execute"])(supportReq as never, supportRes, supportNext);
    requireAnyPermission(["whatsapp:test", "support:execute"])(viewerReq as never, viewerRes, viewerNext);

    expect(supportNext).toHaveBeenCalledTimes(1);
    expect(viewerRes.statusCode).toBe(403);
    expect(viewerNext).not.toHaveBeenCalled();

    const roleRes = createMockRes();
    const roleNext = vi.fn();
    requireRole(["admin", "support"])(supportReq as never, roleRes, roleNext);
    expect(roleNext).toHaveBeenCalledTimes(1);
  });
});
