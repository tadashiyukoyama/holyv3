import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DEV_JWT_SECRET, getEnv, isStrongProductionJwtSecret } from "./env";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("environment validation", () => {
  it("rejects weak production JWT secrets", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "mysql://test:test@127.0.0.1:3306/test");
    vi.stubEnv("JWT_SECRET", DEFAULT_DEV_JWT_SECRET);

    expect(() => getEnv()).toThrowError(/JWT_SECRET: production requires a strong secret/);
  });

  it("accepts a strong production JWT secret", () => {
    const strongSecret = "0123456789abcdef0123456789abcdef";
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "mysql://test:test@127.0.0.1:3306/test");
    vi.stubEnv("JWT_SECRET", strongSecret);

    const env = getEnv();

    expect(env.JWT_SECRET).toBe(strongSecret);
    expect(isStrongProductionJwtSecret(strongSecret)).toBe(true);
  });
});

