import { describe, expect, it } from "vitest";

import * as schema from "../../db/schema";

import { auditOrphanAnchors } from "./orphanAnchorAudit";
import {
  collectOrphanAnchorAuditInput,
  runOrphanAnchorAuditRunner,
  type OrphanAnchorAuditReadOnlyClient,
} from "./orphanAnchorAuditRunner";

type AuditSource = {
  tableGroups: readonly { id: string; anchorTableId: string }[];
  tables: readonly { id: string }[];
};

function createReadOnlyClient(source: AuditSource) {
  const calls: Array<{ fields: Record<string, unknown>; table: unknown }> = [];

  const client = {
    select(fields: Record<string, unknown>) {
      return {
        from(table: unknown) {
          calls.push({ fields, table });

          if (table === schema.tableGroups) return Promise.resolve(source.tableGroups);
          if (table === schema.tables) return Promise.resolve(source.tables);

          throw new Error("unexpected table requested by read-only audit runner");
        },
      };
    },
  } as unknown as OrphanAnchorAuditReadOnlyClient;

  return { client, calls };
}

describe("orphan anchor audit runner", () => {
  it("collects only the minimal read-only columns", async () => {
    const source: AuditSource = {
      tableGroups: [{ id: "group-a", anchorTableId: "table-a" }],
      tables: [{ id: "table-a" }],
    };

    const { client, calls } = createReadOnlyClient(source);
    const collected = await collectOrphanAnchorAuditInput(client);

    expect(calls).toHaveLength(2);
    expect(Object.keys(calls[0]?.fields ?? {})).toEqual(["id", "anchorTableId"]);
    expect(Object.keys(calls[1]?.fields ?? {})).toEqual(["id"]);
    expect(calls[0]?.table).toBe(schema.tableGroups);
    expect(calls[1]?.table).toBe(schema.tables);
    expect(collected).toEqual(source);
  });

  it("returns ok when the collected rows match the pure helper input", async () => {
    const source: AuditSource = {
      tableGroups: [
        { id: "group-a", anchorTableId: "table-a" },
        { id: "group-b", anchorTableId: "table-b" },
      ],
      tables: [{ id: "table-a" }, { id: "table-b" }],
    };

    const { client } = createReadOnlyClient(source);
    const result = await runOrphanAnchorAuditRunner(client);

    expect(result).toEqual(auditOrphanAnchors(source));
    expect(result.status).toBe("ok");
    expect(result.counts).toEqual({
      tableGroups: 2,
      validAnchors: 2,
      orphanAnchors: 0,
    });
  });

  it("returns blocked when the collected rows contain orphan anchors", async () => {
    const source: AuditSource = {
      tableGroups: [
        { id: "group-a", anchorTableId: "table-a" },
        { id: "group-b", anchorTableId: "table-missing" },
      ],
      tables: [{ id: "table-a" }],
    };

    const { client } = createReadOnlyClient(source);
    const result = await runOrphanAnchorAuditRunner(client);

    expect(result.status).toBe("blocked");
    expect(result.counts).toEqual({
      tableGroups: 2,
      validAnchors: 1,
      orphanAnchors: 1,
    });
    expect(result.orphanAnchors).toEqual([
      { groupId: "group-b", anchorTableId: "table-missing" },
    ]);
    expect(result.duplicateAnchorTableIds).toEqual([]);
  });

  it("keeps duplicate anchor ids as diagnostic-only output", async () => {
    const source: AuditSource = {
      tableGroups: [
        { id: "group-a", anchorTableId: "table-a" },
        { id: "group-b", anchorTableId: "table-a" },
      ],
      tables: [{ id: "table-a" }],
    };

    const { client } = createReadOnlyClient(source);
    const result = await runOrphanAnchorAuditRunner(client);

    expect(result.status).toBe("ok");
    expect(result.duplicateAnchorTableIds).toEqual(["table-a"]);
  });
});
