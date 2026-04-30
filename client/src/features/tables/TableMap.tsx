import type { DragEvent, MouseEvent } from "react";
import { buildElapsedLabel } from "./tableTimers";
import { TableCard } from "./TableCard";
import type { TableOccupancy, TableRecord } from "./types";

interface TableMapProps {
  tables: TableRecord[];
  occupancyById: Map<string, TableOccupancy>;
  selectedTableId: string | null;
  canvasWidth: number;
  canvasHeight: number;
  now: number;
  onClearSelection: () => void;
  onTableMouseDown: (event: MouseEvent<HTMLDivElement>, table: TableRecord) => void;
  onTableSelect: (table: TableRecord) => void;
  onDropAssign: (event: DragEvent<HTMLDivElement>, table: TableRecord) => void;
}

export function TableMap({
  tables,
  occupancyById,
  selectedTableId,
  canvasWidth,
  canvasHeight,
  now,
  onClearSelection,
  onTableMouseDown,
  onTableSelect,
  onDropAssign,
}: TableMapProps) {
  return (
    <div
      className="relative overflow-auto rounded-md border bg-muted/20"
      style={{ width: "100%", height: "min(82vh, 980px)", maxWidth: "100%" }}
      onClick={onClearSelection}
    >
      <div
        style={{
          width: canvasWidth,
          height: canvasHeight,
          position: "relative",
          backgroundImage:
            "linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      >
        {tables.map(table => {
          const occupancy = occupancyById.get(table.id) || null;
          const elapsedLabel = buildElapsedLabel(now, occupancy?.active_reservation?.table_assigned_at);

          return (
            <TableCard
              key={table.id}
              table={table}
              occupancy={occupancy}
              selected={selectedTableId === table.id}
              elapsedLabel={elapsedLabel}
              onMouseDown={onTableMouseDown}
              onSelect={onTableSelect}
              onDrop={onDropAssign}
            />
          );
        })}
      </div>
    </div>
  );
}
