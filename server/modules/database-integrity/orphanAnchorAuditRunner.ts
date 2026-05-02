import * as schema from "../../db/schema";
import type { Db } from "../../db";

import {
  auditOrphanAnchors,
  type OrphanAnchorAuditInput,
  type OrphanAnchorAuditResult,
} from "./orphanAnchorAudit";

export type OrphanAnchorAuditReadOnlyClient = Pick<Db, "select">;

export async function collectOrphanAnchorAuditInput(
  client: OrphanAnchorAuditReadOnlyClient
): Promise<OrphanAnchorAuditInput> {
  const tableGroups = await client
    .select({
      id: schema.tableGroups.id,
      anchorTableId: schema.tableGroups.anchorTableId,
    })
    .from(schema.tableGroups);

  const tables = await client.select({ id: schema.tables.id }).from(schema.tables);

  return { tableGroups, tables };
}

export async function runOrphanAnchorAuditRunner(
  client: OrphanAnchorAuditReadOnlyClient
): Promise<OrphanAnchorAuditResult> {
  const input = await collectOrphanAnchorAuditInput(client);
  return auditOrphanAnchors(input);
}
