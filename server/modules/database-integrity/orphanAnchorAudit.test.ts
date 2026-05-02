import { describe, expect, it } from "vitest";

import { auditOrphanAnchors } from "./orphanAnchorAudit";

describe("orphan anchor audit", () => {
  it("returns ok when there are no table groups", () => {
    const result = auditOrphanAnchors({
      tableGroups: [],
      tables: [{ id: "table-a" }],
    });

    expect(result).toEqual({
      status: "ok",
      counts: {
        tableGroups: 0,
        validAnchors: 0,
        orphanAnchors: 0,
      },
      orphanAnchors: [],
      duplicateAnchorTableIds: [],
    });
  });

  it("returns ok when every anchor resolves to an existing table", () => {
    const result = auditOrphanAnchors({
      tableGroups: [
        { id: "group-a", anchorTableId: "table-a" },
        { id: "group-b", anchorTableId: "table-b" },
      ],
      tables: [
        { id: "table-b" },
        { id: "table-a" },
      ],
    });

    expect(result.status).toBe("ok");
    expect(result.counts).toEqual({
      tableGroups: 2,
      validAnchors: 2,
      orphanAnchors: 0,
    });
    expect(result.orphanAnchors).toEqual([]);
    expect(result.duplicateAnchorTableIds).toEqual([]);
  });

  it("blocks when an anchor does not resolve to any table", () => {
    const result = auditOrphanAnchors({
      tableGroups: [
        { id: "group-a", anchorTableId: "table-a" },
        { id: "group-b", anchorTableId: "table-missing" },
        { id: "group-c", anchorTableId: "table-a" },
      ],
      tables: [{ id: "table-a" }],
    });

    expect(result.status).toBe("blocked");
    expect(result.counts).toEqual({
      tableGroups: 3,
      validAnchors: 2,
      orphanAnchors: 1,
    });
    expect(result.orphanAnchors).toEqual([
      { groupId: "group-b", anchorTableId: "table-missing" },
    ]);
    expect(result.duplicateAnchorTableIds).toEqual(["table-a"]);
  });

  it("treats duplicate table ids as harmless input noise for the audit", () => {
    const result = auditOrphanAnchors({
      tableGroups: [{ id: "group-a", anchorTableId: "table-a" }],
      tables: [
        { id: "table-a" },
        { id: "table-a" },
      ],
    });

    expect(result.status).toBe("ok");
    expect(result.counts).toEqual({
      tableGroups: 1,
      validAnchors: 1,
      orphanAnchors: 0,
    });
    expect(result.duplicateAnchorTableIds).toEqual([]);
  });
});
