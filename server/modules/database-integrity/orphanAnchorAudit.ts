export type OrphanAnchorAuditTableGroup = {
  id: string;
  anchorTableId: string;
};

export type OrphanAnchorAuditTable = {
  id: string;
};

export type OrphanAnchorAuditInput = {
  tableGroups: readonly OrphanAnchorAuditTableGroup[];
  tables: readonly OrphanAnchorAuditTable[];
};

export type OrphanAnchorAuditFinding = {
  groupId: string;
  anchorTableId: string;
};

export type OrphanAnchorAuditResult = {
  status: "ok" | "blocked";
  counts: {
    tableGroups: number;
    validAnchors: number;
    orphanAnchors: number;
  };
  orphanAnchors: OrphanAnchorAuditFinding[];
  duplicateAnchorTableIds: string[];
};

export function auditOrphanAnchors(input: OrphanAnchorAuditInput): OrphanAnchorAuditResult {
  const tableIds = new Set(input.tables.map(table => table.id));
  const anchorCounts = new Map<string, number>();
  const duplicateAnchorTableIds = new Set<string>();
  const orphanAnchors: OrphanAnchorAuditFinding[] = [];

  let validAnchors = 0;

  for (const group of input.tableGroups) {
    const nextCount = (anchorCounts.get(group.anchorTableId) ?? 0) + 1;
    anchorCounts.set(group.anchorTableId, nextCount);
    if (nextCount > 1) duplicateAnchorTableIds.add(group.anchorTableId);

    if (tableIds.has(group.anchorTableId)) {
      validAnchors += 1;
      continue;
    }

    orphanAnchors.push({
      groupId: group.id,
      anchorTableId: group.anchorTableId,
    });
  }

  return {
    status: orphanAnchors.length > 0 ? "blocked" : "ok",
    counts: {
      tableGroups: input.tableGroups.length,
      validAnchors,
      orphanAnchors: orphanAnchors.length,
    },
    orphanAnchors,
    duplicateAnchorTableIds: Array.from(duplicateAnchorTableIds),
  };
}
