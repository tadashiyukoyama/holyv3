import { z } from "zod";

export const DEFAULT_DEV_JWT_SECRET = "dev-only-secret-change-me";
const MIN_PRODUCTION_JWT_SECRET_LENGTH = 32;
const WEAK_JWT_SECRETS = new Set([
  DEFAULT_DEV_JWT_SECRET,
  "change-me",
  "changeme",
  "secret",
  "password",
  "jwt-secret",
  "dev-secret",
  "admin",
  "123456",
]);

const EnvSchema = z.object({
  NODE_ENV: z.string().optional(),
  PORT: z.coerce.number().int().positive().optional(),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16).default(DEFAULT_DEV_JWT_SECRET),
  RUN_MIGRATIONS: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  MYSQL_SSL: z.string().optional(),
  PG_SSL: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

export function isStrongProductionJwtSecret(secret: string) {
  const normalized = secret.trim();
  if (normalized.length < MIN_PRODUCTION_JWT_SECRET_LENGTH) return false;
  return !WEAK_JWT_SECRETS.has(normalized.toLowerCase());
}

export function assertProductionSecrets(env: Pick<Env, "NODE_ENV" | "JWT_SECRET">) {
  if (env.NODE_ENV !== "production") return;
  if (!isStrongProductionJwtSecret(env.JWT_SECRET)) {
    throw new Error("Invalid environment:\nJWT_SECRET: production requires a strong secret");
  }
}

export function getEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map(i => `${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment:\n${msg}`);
  }
  assertProductionSecrets(parsed.data);
  return parsed.data;
}
