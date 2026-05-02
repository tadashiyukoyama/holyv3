import { describe, expect, it } from "vitest";
import { listSupportTools } from "./tools";

describe("support tools boundary", () => {
  it("lists the governed support tools", () => {
    const tools = listSupportTools();

    expect(tools).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "db_scan", risk: "read-only", approvalRequired: false }),
        expect.objectContaining({ id: "run_checklist", risk: "read-only", approvalRequired: false }),
        expect.objectContaining({ id: "fix_inconsistencies", risk: "operational", approvalRequired: true }),
      ])
    );
    expect(tools.map(tool => tool.id)).toEqual(["db_scan", "run_checklist", "fix_inconsistencies"]);
  });
});
