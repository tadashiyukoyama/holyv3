import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupportScanResult, SupportToolDefinition } from "./types";

const { scanSupportStateMock } = vi.hoisted(() => ({
  scanSupportStateMock: vi.fn(),
}));

vi.mock("./scan", () => ({
  scanSupportState: scanSupportStateMock,
}));

import {
  isApprovalMandatoryForSupportTool,
  runSupportChecklist,
  shouldBlockSupportToolExecution,
} from "./approvals";

const scanResult: SupportScanResult = {
  counts: {
    tables: 2,
    reservations: 1,
    waitlist: 1,
    customers: 4,
    channels: 3,
    activeChannels: 2,
  },
  alerts: [{ level: "warn", message: "sync pending" }],
};

beforeEach(() => {
  scanSupportStateMock.mockReset();
  scanSupportStateMock.mockResolvedValue(scanResult);
});

describe("support approvals boundary", () => {
  it("runs the open checklist with the scan summary", async () => {
    const result = await runSupportChecklist("open");

    expect(scanSupportStateMock).toHaveBeenCalledTimes(1);
    expect(result.kind).toBe("open");
    expect(result.scan).toBe(scanResult);
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "db", ok: true }),
        expect.objectContaining({ id: "tables", ok: true }),
        expect.objectContaining({ id: "alerts", ok: false }),
      ])
    );
  });

  it("runs the close checklist with the scan summary", async () => {
    const result = await runSupportChecklist("close");

    expect(scanSupportStateMock).toHaveBeenCalledTimes(1);
    expect(result.kind).toBe("close");
    expect(result.scan).toBe(scanResult);
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "pending", ok: true }),
        expect.objectContaining({ id: "backups", ok: true }),
      ])
    );
  });

  it("blocks approval-required tools only when confirm is missing", () => {
    const approvalTool = { id: "fix_inconsistencies", approvalRequired: true } as SupportToolDefinition;
    const readOnlyTool = { id: "db_scan", approvalRequired: false } as SupportToolDefinition;

    expect(shouldBlockSupportToolExecution(approvalTool, false)).toBe(true);
    expect(shouldBlockSupportToolExecution(approvalTool, true)).toBe(false);
    expect(shouldBlockSupportToolExecution(readOnlyTool, false)).toBe(false);
  });

  it("keeps the approval-mandatory classification aligned with governance", () => {
    expect(isApprovalMandatoryForSupportTool("fix_inconsistencies")).toBe(true);
    expect(isApprovalMandatoryForSupportTool("db_scan")).toBe(false);
  });
});
