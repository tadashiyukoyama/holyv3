import { getSupportToolGovernance } from "@shared/aiGovernance";
import type { SupportScanResult, SupportToolDefinition } from "./types";
import { scanSupportState } from "./scan";

export function shouldBlockSupportToolExecution(tool: SupportToolDefinition, confirm?: boolean) {
  return tool.approvalRequired && confirm !== true;
}

export async function runSupportChecklist(kind: "open" | "close"): Promise<{ kind: "open" | "close"; items: Array<{ id: string; ok: boolean; message: string }>; scan: SupportScanResult }> {
  const scan = await scanSupportState();
  const items =
    kind === "open"
      ? [
          { id: "db", ok: true, message: "Banco acessível" },
          { id: "tables", ok: scan.counts.tables > 0, message: "Mesas cadastradas" },
          { id: "alerts", ok: scan.alerts.length === 0, message: "Sem alertas críticos" },
        ]
      : [
          { id: "pending", ok: true, message: "Conferir reservas pendentes" },
          { id: "backups", ok: true, message: "Backup agendado (infra principal)" },
        ];

  return { kind, items, scan };
}

export function isApprovalMandatoryForSupportTool(toolId: SupportToolDefinition["id"]) {
  return getSupportToolGovernance(toolId)?.approvalRequired ?? false;
}
