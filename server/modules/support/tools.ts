import { listSupportTools as listGovernedSupportTools } from "@shared/aiGovernance";
import type { SupportToolDefinition } from "./types";

export function listSupportTools(): SupportToolDefinition[] {
  return listGovernedSupportTools().map(tool => ({ ...tool }));
}
