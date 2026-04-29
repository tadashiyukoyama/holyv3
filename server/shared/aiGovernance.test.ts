import { describe, expect, it } from "vitest";
import {
  getSupportToolGovernance,
  getTelegramActionGovernance,
  listSupportTools,
  redactSensitiveText,
  redactSensitiveValue,
  TELEGRAM_ACTION_GOVERNANCE,
} from "@shared/aiGovernance";

describe("AI/support governance helpers", () => {
  it("classifies support tools with the expected decision and permission", () => {
    const tools = listSupportTools();

    expect(tools).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "db_scan",
          status: "real",
          risk: "read-only",
          decision: "real_now",
          permission: "support:read",
          approvalRequired: false,
        }),
        expect.objectContaining({
          id: "fix_inconsistencies",
          status: "real",
          risk: "operational",
          decision: "approval",
          permission: "support:execute",
          approvalRequired: true,
        }),
      ])
    );

    expect(getSupportToolGovernance("run_checklist")?.decision).toBe("real_now");
  });

  it("classifies telegram actions by risk and decision", () => {
    expect(getTelegramActionGovernance("report")).toMatchObject({
      status: "real",
      risk: "read-only",
      decision: "real_now",
      permission: "support:read",
      approvalRequired: false,
    });

    expect(getTelegramActionGovernance("task")).toMatchObject({
      status: "real",
      risk: "operational",
      decision: "approval",
      permission: "support:execute",
    });

    expect(getTelegramActionGovernance("public_message")).toMatchObject({
      status: "real",
      risk: "critical",
      decision: "approval",
      permission: "support:execute",
      approvalRequired: true,
    });

    expect(Object.values(TELEGRAM_ACTION_GOVERNANCE).every(action => action.status === "real")).toBe(true);
  });

  it("redacts secrets from strings and nested payloads", () => {
    const sanitizedText = redactSensitiveText("Authorization: Bearer abcdef123456");
    expect(sanitizedText).not.toContain("abcdef123456");
    expect(sanitizedText).toContain("[redacted]");

    const sanitizedValue = redactSensitiveValue({
      token: "sk-live-secret",
      nested: {
        accessToken: "abc123",
        label: "ok",
      },
      text: "openai_api_key=sk-live-secret",
    });

    const serialized = JSON.stringify(sanitizedValue);
    expect(serialized).not.toContain("sk-live-secret");
    expect(serialized).not.toContain("abc123");
    expect(serialized).toContain("[redacted]");
  });
});

