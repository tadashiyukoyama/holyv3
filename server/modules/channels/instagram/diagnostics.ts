import { toPublicInstagramInstanceCollection, type PublicInstagramInstanceCollection } from "../../../../shared/messagingStatus";
import { normalizeInstagramInstanceConfig } from "./instances";
import type { InstagramSettingsMap } from "./types";

export function buildInstagramPublicInstanceCollection(
  config: Record<string, unknown> | null | undefined,
  settings: InstagramSettingsMap
): PublicInstagramInstanceCollection {
  return toPublicInstagramInstanceCollection(normalizeInstagramInstanceConfig(config, settings));
}
