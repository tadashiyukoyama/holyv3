import type { WaitlistStatus } from "./status";

export function isAssignableWaitlistStatus(status: WaitlistStatus) {
  return status === "waiting" || status === "contacted";
}

export function isTerminalWaitlistStatus(status: WaitlistStatus) {
  return status === "cancelled";
}
