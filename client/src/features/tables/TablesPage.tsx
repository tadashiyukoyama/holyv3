import { useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent as ReactMouseEvent } from "react";
import { toast } from "sonner";
import { EmptyState, PageHeader } from "@/components/page-chrome";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { useOccupancy, useReservations, useRooms, useTables, useWaitlist } from "@/hooks/useApi";
import { apiFetch } from "@/lib/api";
import { AssignableItemsPanel } from "./AssignableItemsPanel";
import { DailyReservationsPanel } from "./DailyReservationsPanel";
import { PendingMergeNotice } from "./PendingMergeNotice";
import { RoomSelector } from "./RoomSelector";
import { TableDetailsPanel } from "./TableDetailsPanel";
import { TableMap } from "./TableMap";
import { MAP_MIN_HEIGHT, MAP_MIN_WIDTH, TABLE_DRAG_THRESHOLD, type DragState, findMergeCandidate } from "./tableDragDrop";
import { buildElapsedLabel, todayISO } from "./tableTimers";
import type { AssignableItem, PendingMergeState, TableRecord } from "./types";

export default function TablesPage() {
  const { token } = useAuthLocal();
  const roomsQ = useRooms();
  const [roomId, setRoomId] = useState<string | null>(null);
  const tablesQ = useTables(roomId);
  const [localTables, setLocalTables] = useState<TableRecord[]>([]);
  const localTablesRef = useRef<TableRecord[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [pendingMerge, setPendingMerge] = useState<PendingMergeState | null>(null);

  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [selectedTime, setSelectedTime] = useState("20:00");
  const [now, setNow] = useState(() => Date.now());

  const occQ = useOccupancy(selectedDate, selectedTime, roomId);
  const resQ = useReservations(selectedDate, roomId);
  const waitQ = useWaitlist(roomId);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (roomsQ.data?.rooms?.length && !roomId) {
      const defaultRoom = roomsQ.data.rooms.find((room: any) => room.houseKey === "jundiai") || roomsQ.data.rooms[0];
      if (defaultRoom?.id) {
        setRoomId(defaultRoom.id);
      }
    }
  }, [roomsQ.data, roomId]);

  useEffect(() => {
    setLocalTables((tablesQ.data?.tables || []).filter(Boolean));
  }, [tablesQ.data]);

  useEffect(() => {
    localTablesRef.current = localTables.filter(Boolean);
  }, [localTables]);

  const selectedTable = useMemo(
    () => localTables.filter(Boolean).find(table => table.id === selectedTableId) || null,
    [localTables, selectedTableId]
  );

  const tableNameById = useMemo(
    () => new Map((tablesQ.data?.tables || []).map((table: any) => [table.id, table.name])),
    [tablesQ.data]
  );

  const dayReservations = resQ.data?.reservations || [];

  const visibleTables = useMemo(
    () => localTables.filter(Boolean).filter(table => table.isActive && table.mergeRole !== "member"),
    [localTables]
  );

  const occMap = useMemo(() => {
    const map = new Map<string, any>();
    (occQ.data?.tables || []).forEach((item: any) => map.set(item.id, item));
    return map;
  }, [occQ.data]);

  const room = roomsQ.data?.rooms.find((entry: any) => entry.id === roomId) || roomsQ.data?.rooms[0];
  const canvasW = Math.max(room?.width || 900, MAP_MIN_WIDTH);
  const canvasH = Math.max(room?.height || 560, MAP_MIN_HEIGHT);

  const assignables: AssignableItem[] = [
    ...(waitQ.data?.waitlist || [])
      .filter((wait: any) => ["waiting", "contacted"].includes(wait.status))
      .map((wait: any) => ({
        type: "waitlist" as const,
        id: wait.id,
        title: `${wait.customerName} (${wait.partySize}p)`,
        sub: wait.customerPhone || "",
      })),
    ...dayReservations
      .filter((reservation: any) => ["pending", "checked_in", "confirmed"].includes(reservation.status) && !reservation.tableId)
      .map((reservation: any) => ({
        type: "reservation" as const,
        id: reservation.id,
        title: `${reservation.customerName} (${reservation.partySize}p)`,
        sub: `${reservation.reservationTime} ${reservation.tableId ? "• ja tem mesa" : ""}`,
      })),
  ];

  const selectedTableOccupancy = selectedTable ? occMap.get(selectedTable.id) || null : null;
  const selectedTableActiveReservation = selectedTableOccupancy?.active_reservation || null;
  const selectedTableElapsedLabel = buildElapsedLabel(now, selectedTableActiveReservation?.table_assigned_at);

  const patchSelectedTable = (patch: Partial<TableRecord>) => {
    if (!selectedTable) return;
    setLocalTables(prev => prev.map(table => (table.id === selectedTable.id ? { ...table, ...patch } : table)));
  };

  async function refetchAll() {
    await Promise.allSettled([tablesQ.refetch(), occQ.refetch(), resQ.refetch(), waitQ.refetch()]);
  }

  async function createDefaultRoom() {
    try {
      const res = await apiFetch<{ room: any }>("/api/tables/rooms", {
        method: "POST",
        token,
        body: { name: "Jundiaí", width: MAP_MIN_WIDTH, height: MAP_MIN_HEIGHT },
      });
      toast.success("Jundiaí criado");
      roomsQ.refetch();
      setRoomId(res.room.id);
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function addTable() {
    const code = prompt("Codigo da mesa (ex: M01)")?.trim();
    if (!code) return;
    const name = prompt("Nome (ex: Mesa 01)")?.trim() || code;
    const cap = Number(prompt("Capacidade (pessoas)", "2") || "2");
    const shapeInput = prompt("Formato da mesa: redonda ou quadrada", "redonda")?.trim().toLowerCase();
    const shape = shapeInput && (shapeInput.includes("quad") || shapeInput.includes("ret")) ? "rect" : "round";
    try {
      await apiFetch("/api/tables", {
        method: "POST",
        token,
        body: { roomId, code, name, capacity: cap, shape, status: "available" },
      });
      toast.success("Mesa criada");
      tablesQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function saveTable(table: TableRecord) {
    try {
      await apiFetch(`/api/tables/${table.id}`, { method: "PUT", token, body: table });
      toast.success("Mesa atualizada");
      tablesQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function vacateTable(tableId: string) {
    try {
      await apiFetch(`/api/tables/${tableId}/vacate`, {
        method: "POST",
        token,
        body: { reservationDate: selectedDate, reservationTime: selectedTime, roomId },
      });
      toast.success("Mesa desocupada");
      await refetchAll();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function splitTable(tableId: string) {
    try {
      await apiFetch(`/api/tables/${tableId}/split`, {
        method: "POST",
        token,
        body: { reservationDate: selectedDate, reservationTime: selectedTime, roomId },
      });
      toast.success("Mesas separadas");
      setSelectedTableId(null);
      await refetchAll();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function mergeTables(anchorId: string, memberId: string) {
    try {
      await apiFetch(`/api/tables/${anchorId}/merge`, {
        method: "POST",
        token,
        body: {
          memberTableIds: [memberId],
          reservationDate: selectedDate,
          reservationTime: selectedTime,
          roomId,
        },
      });
      toast.success("Mesas unidas");
      setSelectedTableId(anchorId);
      await refetchAll();
    } catch (e: any) {
      toast.error(e.message);
      throw e;
    }
  }

  async function confirmPendingMerge() {
    if (!pendingMerge) return;
    const { anchorId, memberId } = pendingMerge;
    setPendingMerge(null);
    try {
      await mergeTables(anchorId, memberId);
    } catch {
      // mergeTables already reported the error.
    }
  }

  const dragRef = useRef<DragState | null>(null);

  function onTableMouseDown(e: ReactMouseEvent<HTMLDivElement>, table: TableRecord) {
    e.preventDefault();
    e.stopPropagation();
    setSelectedTableId(table.id);

    dragRef.current = {
      id: table.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: Number(table.x || 0),
      origY: Number(table.y || 0),
      origW: Number(table.w || 90),
      origH: Number(table.h || 90),
      rotation: Number(table.rotation || 0),
      currentX: Number(table.x || 0),
      currentY: Number(table.y || 0),
      hasMoved: false,
    };

    const onMove = (ev: MouseEvent) => {
      if (!dragRef.current) return;
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      if (!dragRef.current.hasMoved && Math.hypot(dx, dy) < TABLE_DRAG_THRESHOLD) return;
      dragRef.current.hasMoved = true;
      const nextX = Math.max(0, Math.round(dragRef.current.origX + dx));
      const nextY = Math.max(0, Math.round(dragRef.current.origY + dy));
      dragRef.current.currentX = nextX;
      dragRef.current.currentY = nextY;
      setLocalTables(prev =>
        prev.filter(Boolean).map(item =>
          item.id === dragRef.current!.id
            ? { ...item, x: nextX, y: nextY }
            : item
        )
      );
    };

    const onUp = async () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      const drag = dragRef.current;
      dragRef.current = null;
      if (!drag) return;
      if (!drag.hasMoved) return;

      const moved = {
        ...(localTablesRef.current.find(item => item.id === drag.id) || table),
        x: drag.currentX,
        y: drag.currentY,
        w: drag.origW,
        h: drag.origH,
        rotation: drag.rotation,
      };

      try {
        await apiFetch(`/api/tables/${drag.id}/move`, {
          method: "POST",
          token,
          body: { x: moved.x, y: moved.y, w: moved.w, h: moved.h, rotation: moved.rotation || 0 },
        });
      } catch (e: any) {
        toast.error(e.message);
        tablesQ.refetch();
        return;
      }

      const movedEffective = occMap.get(moved.id)?.effective_status || moved.status;
      if (movedEffective !== "available") return;

      const candidate = findMergeCandidate(moved, localTablesRef.current, occMap);
      if (!candidate) return;

      const movedRole = moved.mergeRole || "single";
      const candidateRole = candidate.mergeRole || "single";
      if (movedRole === "member" || candidateRole === "member") return;
      if (movedRole === "anchor" && candidateRole === "anchor") return;
      if (movedRole !== "single" && movedRole !== "anchor") return;
      if (candidateRole !== "single" && candidateRole !== "anchor") return;

      const anchorId = candidateRole === "anchor" && movedRole === "single" ? candidate.id : moved.id;
      const memberId = anchorId === moved.id ? candidate.id : moved.id;
      const anchorName = localTablesRef.current.find(item => item.id === anchorId)?.name || candidate.name || "Mesa";
      const memberName = localTablesRef.current.find(item => item.id === memberId)?.name || moved.name || "Mesa";
      setPendingMerge({ anchorId, memberId, anchorName, memberName });
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  async function onDropAssign(e: DragEvent<HTMLDivElement>, table: TableRecord) {
    e.preventDefault();
    e.stopPropagation();
    const raw = e.dataTransfer.getData("application/json");
    if (!raw) return;
    let payload: any = null;
    try {
      payload = JSON.parse(raw);
    } catch {
      return;
    }
    if (!payload?.source_type || !payload?.source_id) return;

    try {
      await apiFetch("/api/assign/table", {
        method: "POST",
        token,
        body: {
          ...payload,
          table_id: table.id,
          reservation_date: selectedDate,
          reservation_time: selectedTime,
        },
      });
      toast.success(`Alocado na ${table.name}`);
      await Promise.allSettled([resQ.refetch(), waitQ.refetch(), occQ.refetch()]);
    } catch (err: any) {
      toast.error(err.message);
    }
  }

  if (roomsQ.isLoading) {
    return <div className="p-6">Carregando...</div>;
  }

  if (!roomsQ.data?.rooms?.length) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Salão e mesas"
          title="Mesas e salão"
          description="Crie o primeiro salão para começar a desenhar a operação."
          actions={
            <Button className="rounded-xl" onClick={createDefaultRoom}>
              Criar salão padrão
            </Button>
          }
        />
        <EmptyState
          title="Nenhum salão cadastrado"
          description="Depois de criar o salão padrão, o mapa e as mesas passam a aparecer aqui."
          action={<Button onClick={createDefaultRoom}>Criar salão padrão</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,3.1fr)_minmax(300px,0.72fr)]">
        <Card className="min-h-[calc(100vh-230px)] border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Mapa do salão</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <RoomSelector
              rooms={roomsQ.data.rooms}
              roomId={roomId}
              selectedDate={selectedDate}
              selectedTime={selectedTime}
              onRoomChange={setRoomId}
              onDateChange={setSelectedDate}
              onTimeChange={setSelectedTime}
              onRefreshStatus={() => occQ.refetch()}
              onCreateTable={addTable}
              onClearSelection={() => setSelectedTableId(null)}
            />

            <TableMap
              tables={visibleTables}
              occupancyById={occMap}
              selectedTableId={selectedTableId}
              canvasWidth={canvasW}
              canvasHeight={canvasH}
              now={now}
              onClearSelection={() => setSelectedTableId(null)}
              onTableMouseDown={onTableMouseDown}
              onTableSelect={table => setSelectedTableId(table.id)}
              onDropAssign={onDropAssign}
            />
          </CardContent>
        </Card>

        <div className="space-y-2">
          <PendingMergeNotice pendingMerge={pendingMerge} onConfirm={confirmPendingMerge} onDismiss={() => setPendingMerge(null)} />

          <TableDetailsPanel
            selectedTable={selectedTable}
            activeReservation={selectedTableActiveReservation}
            elapsedLabel={selectedTableElapsedLabel}
            onCodeChange={value => patchSelectedTable({ code: value })}
            onNameChange={value => patchSelectedTable({ name: value })}
            onCapacityChange={value => patchSelectedTable({ capacity: value })}
            onStatusChange={value => patchSelectedTable({ status: value })}
            onShapeChange={value => patchSelectedTable({ shape: value })}
            onSplit={() => selectedTable && splitTable(selectedTable.id)}
            onVacate={() => selectedTable && vacateTable(selectedTable.id)}
            onSave={() => selectedTable && saveTable(selectedTable)}
          />

          <DailyReservationsPanel selectedDate={selectedDate} reservations={dayReservations} tableNameById={tableNameById} />

          <AssignableItemsPanel
            items={assignables}
            onDragStartItem={(e, item) => {
              e.dataTransfer.setData("application/json", JSON.stringify({ source_type: item.type, source_id: item.id }));
              e.dataTransfer.effectAllowed = "move";
            }}
          />
        </div>
      </div>
    </div>
  );
}
