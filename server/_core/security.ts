import type { NextFunction, Request, Response } from "express";
import { HOLYWATER_DEFAULT_ALLOWED_ORIGINS } from "../../shared/runtimeUrls";

type RateLimitConfig = {
  windowMs: number;
  max: number;
  keyPrefix: string;
  label: string;
};

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

const DEFAULT_ALLOWED_ORIGINS = [...HOLYWATER_DEFAULT_ALLOWED_ORIGINS];

const MAPS_CSP_ORIGINS = [
  "https://forge.butterfly-effect.dev",
  "https://maps.googleapis.com",
  "https://maps.gstatic.com",
  "https://fonts.googleapis.com",
  "https://fonts.gstatic.com",
];

const buckets = new Map<string, RateLimitBucket>();

function normalizeOrigin(value: string) {
  return value.trim().replace(/\/+$/, "");
}

export function getAllowedSocketOrigins() {
  const raw = process.env.PUBLIC_ORIGINS ?? process.env.ALLOWED_ORIGINS ?? "";
  const envOrigins = raw
    .split(",")
    .map(origin => normalizeOrigin(origin))
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...envOrigins]));
}

function getForwardedIp(req: Request) {
  const forwardedFor = req.headers["x-forwarded-for"];
  const first = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor?.split(",")[0];
  const candidate = first?.trim() || req.ip || req.socket.remoteAddress || "unknown";
  return candidate.replace(/^::ffff:/, "");
}

function getRateLimitKey(req: Request, prefix: string) {
  const authed = req as Request & { user?: { id?: string } };
  const actor = authed.user?.id?.trim() || getForwardedIp(req);
  return `${prefix}:${actor}`;
}

function pruneRateLimitBuckets(now: number) {
  Array.from(buckets.entries()).forEach(([key, bucket]) => {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  });
}

export function createRateLimiter(config: RateLimitConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    pruneRateLimitBuckets(now);

    const key = getRateLimitKey(req, config.keyPrefix);
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + config.windowMs });
      return next();
    }

    bucket.count += 1;
    if (bucket.count > config.max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader("retry-after", String(retryAfterSeconds));
      return res.status(429).json({
        error: "rate_limited",
        scope: config.label,
        retryAfterSeconds,
      });
    }

    return next();
  };
}

function buildContentSecurityPolicy() {
  const scriptSrc = ["'self'", ...MAPS_CSP_ORIGINS];
  const connectSrc = ["'self'", "https:", "wss:", ...MAPS_CSP_ORIGINS];
  const imgSrc = ["'self'", "data:", "blob:", "https:"];
  const styleSrc = ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"];
  const fontSrc = ["'self'", "data:", "https://fonts.gstatic.com"];

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "form-action 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    `connect-src ${connectSrc.join(" ")}`,
    `img-src ${imgSrc.join(" ")}`,
    `style-src ${styleSrc.join(" ")}`,
    `font-src ${fontSrc.join(" ")}`,
  ].join("; ");
}

function isSecureRequest(req: Request) {
  if (req.secure || req.protocol === "https") return true;
  const forwardedProto = req.headers["x-forwarded-proto"];
  const values = Array.isArray(forwardedProto) ? forwardedProto : forwardedProto?.split(",") ?? [];
  return values.some(proto => proto.trim().toLowerCase() === "https");
}

export function applySecurityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.setHeader("Content-Security-Policy", buildContentSecurityPolicy());

  if (isSecureRequest(req)) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  return next();
}
