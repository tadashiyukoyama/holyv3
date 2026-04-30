import type { DragEvent, MouseEvent } from "react";
import { getTableDrawSize, tableStatusClass } from "./tableDragDrop";
import type { TableOccupancy, TableRecord } from "./types";

interface TableCardProps {
  table: TableRecord;
  occupancy: TableOccupancy | null;
  selected: boolean;
  elapsedLabel: string | null;
  onMouseDown: (event: MouseEvent<HTMLDivElement>, table: TableRecord) => void;
  onSelect: (table: TableRecord) => void;
  onDrop: (event: DragEvent<HTMLDivElement>, table: TableRecord) => void;
}

export function TableCard({ table, occupancy, selected, elapsedLabel, onMouseDown, onSelect, onDrop }: TableCardProps) {
  const drawSize = getTableDrawSize(table);
  const effective = occupancy?.effective_status || table.status;

  return (
    <div
      className={`absolute select-none cursor-move border p-2 text-xs leading-tight whitespace-pre-line shadow-sm ${
        table.shape === "round" ? "rounded-full text-center" : "rounded-2xl text-center"
      } ${tableStatusClass(effective)} ${selected ? "ring-2 ring-primary" : ""}`}
      style={{
        left: table.x,
        top: table.y,
        width: drawSize.width,
        height: drawSize.height,
        transform: `rotate(${table.rotation || 0}deg)`,
      }}
      onMouseDown={e => onMouseDown(e, table)}
      onClick={e => {
        e.stopPropagation();
        onSelect(table);
      }}
      onDragOver={e => {
        if (e.dataTransfer.types.includes("application/json")) e.preventDefault();
      }}
      onDrop={e => onDrop(e, table)}
      title={occupancy?.active_reservation ? `Reserva: ${occupancy.active_reservation.code} • ${occupancy.active_reservation.customer_name}` : ""}
    >
      {table.name}
      {"\n"}
      {table.capacity}p
      {table.mergeRole === "anchor" && table.groupId ? "\nAgrupada" : ""}
      {elapsedLabel ? `\n${elapsedLabel}` : ""}
    </div>
  );
}
