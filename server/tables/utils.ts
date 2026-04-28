import { schema } from "../db";

export type TableRow = typeof schema.tables.$inferSelect;

export type TableSnapshot = {
  id: string;
  roomId: string | null;
  code: string;
  name: string;
  capacity: number;
  shape: string;
  status: string;
  isActive: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  notes: string | null;
};

export function isVisibleTable(table: TableRow) {
  return table.isActive && table.mergeRole !== "member";
}

export function isSelectableTable(table: TableRow) {
  return isVisibleTable(table) && table.status === "available";
}

export function tableSnapshot(table: TableRow): TableSnapshot {
  return {
    id: table.id,
    roomId: table.roomId,
    code: table.code,
    name: table.name,
    capacity: table.capacity,
    shape: table.shape,
    status: table.status,
    isActive: table.isActive,
    x: table.x,
    y: table.y,
    w: table.w,
    h: table.h,
    rotation: table.rotation,
    notes: table.notes ?? null,
  };
}

export function restoreTableFromSnapshot(snapshot: TableSnapshot) {
  return {
    roomId: snapshot.roomId,
    code: snapshot.code,
    name: snapshot.name,
    capacity: snapshot.capacity,
    shape: snapshot.shape,
    status: snapshot.status,
    isActive: snapshot.isActive,
    x: snapshot.x,
    y: snapshot.y,
    w: snapshot.w,
    h: snapshot.h,
    rotation: snapshot.rotation,
    notes: snapshot.notes,
  };
}

export function computeTableBounds(tables: Pick<TableRow, "x" | "y" | "w" | "h">[]) {
  if (!tables.length) {
    return { x: 10, y: 10, w: 90, h: 90 };
  }

  const left = Math.min(...tables.map(table => table.x));
  const top = Math.min(...tables.map(table => table.y));
  const right = Math.max(...tables.map(table => table.x + table.w));
  const bottom = Math.max(...tables.map(table => table.y + table.h));

  return {
    x: left,
    y: top,
    w: Math.max(30, right - left),
    h: Math.max(30, bottom - top),
  };
}

export function buildMergedTableName(items: Array<{ name: string }>) {
  const names = items.map(item => item.name.trim()).filter(Boolean);
  if (!names.length) return "Mesa agrupada";
  return names.join(" + ");
}
