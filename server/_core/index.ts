import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { getEnv } from "./env";
import { runMigrationsIfEnabled } from "../db/migrate";
import { ensureAdminUser } from "../auth/seed";
import { ensureMessagingChannels } from "../messaging/service";
import { healthRouter } from "../routes/health";
import { authRouter } from "../routes/auth";
import { authMiddleware } from "../auth/middleware";
import { ensureReservationRooms } from "../reservations/rooms";
import { startReservationReminderWorker } from "../messaging/reservationReminders";
import { tablesRouter } from "../routes/tables";
import { reservationsRouter } from "../routes/reservations";
import { waitlistRouter } from "../routes/waitlist";
import { customersRouter } from "../routes/customers";
import { settingsRouter } from "../routes/settings";
import { occupancyRouter } from "../routes/occupancy";
import { assignRouter } from "../routes/assign";
import { supportRouter } from "../routes/support";
import { eventsRouter } from "../routes/events";
import { couponsRouter } from "../routes/coupons";
import { whatsappRouter } from "../routes/whatsapp";
import { messagingRouter } from "../routes/messaging";
import { maintenanceRouter } from "../routes/maintenance";
import { messagingWebhookRouter } from "../routes/messaging-webhooks";
import { publicRouter } from "../routes/public";
import { mountMenuMediaRoutes } from "../content/menuMedia";
import { setRealtimeServer } from "../realtime";
import { applySecurityHeaders, createRateLimiter, getAllowedSocketOrigins } from "./security";

const env = getEnv();
const runningOnManagedHost = Boolean(process.env.WEBSITE_INSTANCE_ID || process.env.WEBSITE_SITE_NAME);
const nodeEnv = env.NODE_ENV ?? (runningOnManagedHost ? "production" : "development");
const isDev = nodeEnv !== "production";
const allowedSocketOrigins = getAllowedSocketOrigins();
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buffer) => {
      (req as express.Request & { rawBody?: string }).rawBody = buffer.toString("utf8");
    },
  })
);
if (!isDev) {
  app.use(applySecurityHeaders);
}

const server = createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: allowedSocketOrigins,
    credentials: true,
  },
});
setRealtimeServer(io);

const authLoginRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 6,
  keyPrefix: "auth_login",
  label: "auth_login",
});

const publicWebhookRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  keyPrefix: "public_webhook",
  label: "public_webhook",
});

const publicWriteRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  keyPrefix: "public_write",
  label: "public_write",
});

const adminApiRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 240,
  keyPrefix: "admin_api",
  label: "admin_api",
});

// basic realtime: broadcast on demand
export function emitEvent(event: string, payload: any) {
  io.emit(event, payload);
}

// Public
app.use("/api/health", healthRouter());
app.use("/api/auth/login", isDev ? (_req, _res, next) => next() : authLoginRateLimit);
app.use("/api/auth", authRouter(env.JWT_SECRET));
app.use("/api/public/site-chat", isDev ? (_req, _res, next) => next() : publicWriteRateLimit);
app.use("/api/public/reservations", isDev ? (_req, _res, next) => next() : publicWriteRateLimit);
app.use("/api/public", publicRouter());
app.use("/webhooks/messaging", isDev ? (_req, _res, next) => next() : publicWebhookRateLimit, messagingWebhookRouter());
mountMenuMediaRoutes(app);

// Protected (everything else)
app.use("/api", authMiddleware(env.JWT_SECRET));
if (!isDev) {
  app.use("/api", adminApiRateLimit);
}
app.use("/api/tables", tablesRouter());
app.use("/api/reservations", reservationsRouter());
app.use("/api/waitlist", waitlistRouter());
app.use("/api/customers", customersRouter());
app.use("/api/settings", settingsRouter());
app.use("/api/occupancy", occupancyRouter());
app.use("/api/assign", assignRouter());
app.use("/api/support", supportRouter());
app.use("/api/messaging", messagingRouter());
app.use("/api/admin/maintenance", maintenanceRouter());
app.use("/api/events", eventsRouter());
app.use("/api/coupons", couponsRouter());
app.use("/api/whatsapp", whatsappRouter());

app.get("/api/version", (_req, res) => {
  res.json({ name: "holywater-reservas", build: process.env.BUILD_TAG || "dev" });
});

(async () => {
  try {
    await runMigrationsIfEnabled();
    await ensureAdminUser();
    await ensureMessagingChannels();
    await ensureReservationRooms();
  } catch (e) {
    // If DB is down, don't crash hard in dev; in prod you want to fail fast.
    console.error("Startup DB step failed:", e);
  }

  startReservationReminderWorker();

  if (isDev) {
    const { setupVite } = await import("./vite");
    await setupVite(app, server);
  } else {
    const { serveStatic } = await import("./vite");
    serveStatic(app);
  }

  const port = env.PORT || 3000;
  server.listen(port, () => {
    console.log(`Holy Water app listening on http://localhost:${port}`);
  });
})();

