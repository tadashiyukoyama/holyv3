import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { applySecurityHeaders, createRateLimiter } from "../../../server/_core/security";
import { mountMenuMediaRoutes } from "../../../server/content/menuMedia";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  const isDev = process.env.NODE_ENV === "development";

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  if (!isDev) {
    app.use(applySecurityHeaders);
  }

  const oauthCallbackRateLimit = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    keyPrefix: "site_oauth_callback",
    label: "site_oauth_callback",
  });

  const trpcRateLimit = createRateLimiter({
    windowMs: 60 * 1000,
    max: 180,
    keyPrefix: "site_trpc",
    label: "site_trpc",
  });

  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  mountMenuMediaRoutes(app);
  // OAuth callback under /api/oauth/callback
  app.use("/api/oauth/callback", isDev ? (_req, _res, next) => next() : oauthCallbackRateLimit);
  registerOAuthRoutes(app);
  // tRPC API
  app.use("/api/trpc", isDev ? (_req, _res, next) => next() : trpcRateLimit);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (isDev) {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);

