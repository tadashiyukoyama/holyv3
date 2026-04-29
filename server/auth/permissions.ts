import type { NextFunction, Response } from "express";
import type { AuthedRequest } from "./middleware";

export const APP_ROLES = ["admin", "manager", "attendant", "support", "viewer"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const APP_PERMISSIONS = [
  "settings:read",
  "settings:write",
  "messaging:read",
  "whatsapp:read",
  "whatsapp:test",
  "customers:read",
  "customers:write",
  "reservations:read",
  "reservations:write",
  "reservations:delete",
  "tables:read",
  "tables:write",
  "tables:dangerous",
  "waitlist:read",
  "waitlist:write",
  "support:read",
  "support:execute",
  "maintenance:admin",
] as const;
export type AppPermission = (typeof APP_PERMISSIONS)[number];

type AuthenticatedUser = NonNullable<AuthedRequest["user"]>;

export const ROLE_PERMISSIONS: Record<AppRole, readonly AppPermission[]> = {
  admin: APP_PERMISSIONS,
  manager: [
    "settings:read",
    "messaging:read",
    "whatsapp:read",
    "customers:read",
    "customers:write",
    "reservations:read",
    "reservations:write",
    "reservations:delete",
    "tables:read",
    "tables:write",
    "tables:dangerous",
    "waitlist:read",
    "waitlist:write",
    "support:read",
  ],
  attendant: [
    "customers:read",
    "customers:write",
    "reservations:read",
    "reservations:write",
    "tables:read",
    "tables:write",
    "waitlist:read",
    "waitlist:write",
  ],
  support: [
    "settings:read",
    "messaging:read",
    "whatsapp:read",
    "whatsapp:test",
    "customers:read",
    "reservations:read",
    "tables:read",
    "waitlist:read",
    "support:read",
    "support:execute",
  ],
  viewer: ["customers:read", "reservations:read", "tables:read", "waitlist:read"],
};

const ROLE_PERMISSION_SETS: Record<AppRole, ReadonlySet<AppPermission>> = {
  admin: new Set(ROLE_PERMISSIONS.admin),
  manager: new Set(ROLE_PERMISSIONS.manager),
  attendant: new Set(ROLE_PERMISSIONS.attendant),
  support: new Set(ROLE_PERMISSIONS.support),
  viewer: new Set(ROLE_PERMISSIONS.viewer),
};

function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}

function requireAuthenticatedUser(req: AuthedRequest, res: Response): AuthenticatedUser | null {
  if (!req.user) {
    res.status(401).json({ error: "missing_token" });
    return null;
  }
  return req.user;
}

function denyForbidden(res: Response) {
  return res.status(403).json({ error: "forbidden" });
}

export function getPermissionsForRole(role: string | null | undefined): readonly AppPermission[] {
  if (!isAppRole(role)) return [];
  return ROLE_PERMISSIONS[role];
}

export function hasPermission(user: Pick<AuthenticatedUser, "role"> | null | undefined, permission: AppPermission) {
  if (!user || !isAppRole(user.role)) return false;
  return ROLE_PERMISSION_SETS[user.role].has(permission);
}

export function hasAnyPermission(user: Pick<AuthenticatedUser, "role"> | null | undefined, permissions: readonly AppPermission[]) {
  return permissions.some(permission => hasPermission(user, permission));
}

export function requirePermission(permission: AppPermission) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = requireAuthenticatedUser(req, res);
    if (!user) return;
    if (!hasPermission(user, permission)) return denyForbidden(res);
    return next();
  };
}

export function requireAnyPermission(permissions: readonly AppPermission[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = requireAuthenticatedUser(req, res);
    if (!user) return;
    if (!hasAnyPermission(user, permissions)) return denyForbidden(res);
    return next();
  };
}

export function requireRole(roles: readonly AppRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = requireAuthenticatedUser(req, res);
    if (!user) return;
    if (!isAppRole(user.role) || !roles.includes(user.role)) return denyForbidden(res);
    return next();
  };
}
