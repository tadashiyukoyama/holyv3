import type { TableOccupancy, TableRecord } from "./types";

export const MAP_MIN_WIDTH = 1800;
export const MAP_MIN_HEIGHT = 1200;
export const TABLE_DRAG_THRESHOLD = 8;

export interface DragState {
  id: string;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  rotation: number;
  currentX: number;
  currentY: number;
  hasMoved: boolean;
}

export function rectDistance(a: TableRecord, b: TableRecord) {
  const aRight = Number(a.x || 0) + Number(a.w || 90);
  const bRight = Number(b.x || 0) + Number(b.w || 90);
  const aBottom = Number(a.y || 0) + Number(a.h || 90);
  const bBottom = Number(b.y || 0) + Number(b.h || 90);
  const horizontalGap = aRight < b.x ? b.x - aRight : bRight < a.x ? a.x - bRight : 0;
  const verticalGap = aBottom < b.y ? b.y - aBottom : bBottom < a.y ? a.y - bBottom : 0;
  return Math.hypot(horizontalGap, verticalGap);
}

export function getTableDrawSize(table: Pick<TableRecord, "w" | "h" | "shape">) {
  const rawW = Number(table.w || 90);
  const rawH = Number(table.h || 90);
  const size = Math.max(56, Math.min(Math.max(rawW, rawH), 72));

  if (table.shape === "round") {
    return { width: size, height: size };
  }

  return { width: size, height: size };
}

export function withDrawSize(table: TableRecord) {
  const size = getTableDrawSize(table);
  return { ...table, w: size.width, h: size.height };
}

export function tableStatusClass(effectiveStatus?: string | null) {
  switch (effectiveStatus) {
    case "occupied":
      return "bg-red-500/20 border-red-500";
    case "blocked":
    case "out_of_service":
      return "bg-yellow-500/20 border-yellow-500";
    default:
      return "bg-emerald-500/10 border-emerald-500/40";
  }
}

export function findMergeCandidate(
  moved: TableRecord,
  tables: TableRecord[],
  occupancyById: Map<string, TableOccupancy>
) {
  const movedFootprint = withDrawSize(moved);
  const candidates = tables.filter(table => {
    if (table.id === moved.id) return false;
    if (!table.isActive || table.mergeRole === "member") return false;
    if (table.roomId !== moved.roomId) return false;
    const occ = occupancyById.get(table.id);
    const effective = occ?.effective_status || table.status;
    return effective === "available";
  });

  let best: TableRecord | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const distance = rectDistance(movedFootprint, withDrawSize(candidate));
    if (distance > 42) continue;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  }
  return best;
}
