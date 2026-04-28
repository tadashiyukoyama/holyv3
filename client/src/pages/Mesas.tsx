import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { useOccupancy, useReservations, useRooms, useTables, useWaitlist } from "@/hooks/useApi";
import { EmptyState, PageHeader } from "@/components/page-chrome";

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatTime(value: string | null | undefined) {
  return String(value || "").slice(0, 5);
}

function formatElapsedMinutes(totalMinutes: number) {
  if (!Number.isFinite(totalMinutes) || totalMinutes < 0) return null;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes} min`;
  return `${hours}h${String(minutes).padStart(2, "0")}`;
}

type Table = any;

const MAP_MIN_WIDTH = 1800;
const MAP_MIN_HEIGHT = 1200;
const TABLE_DRAG_THRESHOLD = 8;

type DragState = {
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
};

function rectDistance(a: Table, b: Table) {
  const horizontalGap = a.x + a.w < b.x ? b.x - (a.x + a.w) : b.x + b.w < a.x ? a.x - (b.x + b.w) : 0;
  const verticalGap = a.y + a.h < b.y ? b.y - (a.y + a.h) : b.y + b.h < a.y ? a.y - (b.y + b.h) : 0;
  return Math.hypot(horizontalGap, verticalGap);
}

function getTableDrawSize(table: Table) {
  const rawW = Number(table.w || 90);
  const rawH = Number(table.h || 90);
  const size = Math.max(56, Math.min(Math.max(rawW, rawH), 72));

  if (table.shape === "round") {
    return { width: size, height: size };
  }

  return { width: size, height: size };
}

function withDrawSize(table: Table) {
  const size = getTableDrawSize(table);
  return { ...table, w: size.width, h: size.height };
}

function reservationStatusClass(status?: string | null) {
  switch (status) {
    case "confirmed":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "checked_in":
      return "border-sky-200 bg-sky-50 text-sky-700";
    case "pending":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "cancelled":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "completed":
      return "border-slate-200 bg-slate-100 text-slate-700";
    case "no_show":
      return "border-red-200 bg-red-50 text-red-700";
    default:
      return "border-slate-200 bg-white text-slate-700";
  }
}

export default function Mesas() {
  const { token } = useAuthLocal();
  const roomsQ = useRooms();
  const [roomId, setRoomId] = useState<string | null>(null);
  const tablesQ = useTables(roomId);
  const [localTables, setLocalTables] = useState<Table[]>([]);
  const localTablesRef = useRef<Table[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [pendingMerge, setPendingMerge] = useState<{
    anchorId: string;
    memberId: string;
    anchorName: string;
    memberName: string;
  } | null>(null);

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
      const defaultRoom = roomsQ.data.rooms.find((r: any) => r.houseKey === "jundiai") || roomsQ.data.rooms[0];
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
    () => localTables.filter(Boolean).find(t => t.id === selectedTableId) || null,
    [localTables, selectedTableId]
  );

  const tableNameById = useMemo(
    () => new Map((tablesQ.data?.tables || []).map((t: any) => [t.id, t.name])),
    [tablesQ.data]
  );

  const dayReservations = resQ.data?.reservations || [];

  const visibleTables = useMemo(
    () => localTables.filter(Boolean).filter(t => t.isActive && t.mergeRole !== "member"),
    [localTables]
  );

  const occMap = useMemo(() => {
    const m = new Map<string, any>();
    (occQ.data?.tables || []).forEach((o: any) => m.set(o.id, o));
    return m;
  }, [occQ.data]);

  const room = roomsQ.data?.rooms.find((r: any) => r.id === roomId) || roomsQ.data?.rooms[0];
  const canvasW = Math.max(room?.width || 900, MAP_MIN_WIDTH);
  const canvasH = Math.max(room?.height || 560, MAP_MIN_HEIGHT);

  const assignables = [
    ...(waitQ.data?.waitlist || [])
      .filter((w: any) => ["waiting", "contacted"].includes(w.status))
      .map((w: any) => ({ type: "waitlist", id: w.id, title: `${w.customerName} (${w.partySize}p)`, sub: w.customerPhone || "" })),
    ...dayReservations
      .filter((r: any) => ["pending", "checked_in", "confirmed"].includes(r.status) && !r.tableId)
      .map((r: any) => ({
        type: "reservation",
        id: r.id,
        title: `${r.customerName} (${r.partySize}p)`,
        sub: `${r.reservationTime} ${r.tableId ? "• ja tem mesa" : ""}`,
      })),
  ];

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

  async function saveTable(t: Table) {
    try {
      await apiFetch(`/api/tables/${t.id}`, { method: "PUT", token, body: t });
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

  function findMergeCandidate(moved: Table) {
    const movedFootprint = withDrawSize(moved);
    const candidates = localTablesRef.current.filter(Boolean).filter(table => {
      if (table.id === moved.id) return false;
      if (!table.isActive || table.mergeRole === "member") return false;
      if (table.roomId !== moved.roomId) return false;
      const occ = occMap.get(table.id);
      const effective = occ?.effective_status || table.status;
      return effective === "available";
    });

    let best: Table | null = null;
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

  function onTableMouseDown(e: React.MouseEvent, t: Table) {
    e.preventDefault();
    e.stopPropagation();
    setSelectedTableId(t.id);

    dragRef.current = {
      id: t.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: Number(t.x || 0),
      origY: Number(t.y || 0),
      origW: Number(t.w || 90),
      origH: Number(t.h || 90),
      rotation: Number(t.rotation || 0),
      currentX: Number(t.x || 0),
      currentY: Number(t.y || 0),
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
        prev.filter(Boolean).map(x =>
          x.id === dragRef.current!.id
            ? { ...x, x: nextX, y: nextY }
            : x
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
        ...(localTablesRef.current.filter(Boolean).find(x => x.id === drag.id) || t),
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

      const candidate = findMergeCandidate(moved);
      if (!candidate) return;

      const movedRole = moved.mergeRole || "single";
      const candidateRole = candidate.mergeRole || "single";
      if (movedRole === "member" || candidateRole === "member") return;
      if (movedRole === "anchor" && candidateRole === "anchor") return;
      if (movedRole !== "single" && movedRole !== "anchor") return;
      if (candidateRole !== "single" && candidateRole !== "anchor") return;

      const anchorId = candidateRole === "anchor" && movedRole === "single" ? candidate.id : moved.id;
      const memberId = anchorId === moved.id ? candidate.id : moved.id;
      const anchorName = localTablesRef.current.find(x => x.id === anchorId)?.name || candidate.name || "Mesa";
      const memberName = localTablesRef.current.find(x => x.id === memberId)?.name || moved.name || "Mesa";
      setPendingMerge({ anchorId, memberId, anchorName, memberName });
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  async function onDropAssign(e: React.DragEvent, table: Table) {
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

  const dragRef = useRef<DragState | null>(null);

  const selectedTableOccupancy = selectedTable ? occMap.get(selectedTable.id) || null : null;
  const selectedTableActiveReservation = selectedTableOccupancy?.active_reservation || null;
  const selectedTableElapsedLabel = selectedTableActiveReservation?.table_assigned_at
    ? formatElapsedMinutes(Math.max(0, Math.floor((now - new Date(selectedTableActiveReservation.table_assigned_at).getTime()) / 60000)))
    : null;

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
            <div className="flex flex-wrap gap-3 items-end">
              <div className="w-56">
                <Label>Salão</Label>
                <Select value={roomId || ""} onValueChange={v => setRoomId(v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {roomsQ.data.rooms.map((r: any) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Data</Label>
                <Input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} />
              </div>
              <div>
                <Label>Hora</Label>
                <Input type="time" value={selectedTime} onChange={e => setSelectedTime(e.target.value)} />
              </div>
              <Button variant="outline" onClick={() => occQ.refetch()}>
                Status automatico
              </Button>
              <Button variant="outline" onClick={addTable} disabled={!roomId}>
                Criar mesa
              </Button>
              <Button variant="outline" onClick={() => setSelectedTableId(null)}>
                Limpar selecao
              </Button>
            </div>

            <div
              className="relative overflow-auto rounded-md border bg-muted/20"
              style={{ width: "100%", height: "min(82vh, 980px)", maxWidth: "100%" }}
              onClick={() => setSelectedTableId(null)}
            >
              <div
                style={{
                  width: canvasW,
                  height: canvasH,
                  position: "relative",
                  backgroundImage:
                    "linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)",
                  backgroundSize: "48px 48px",
                }}
              >
                {visibleTables.map(t => {
                  const occ = occMap.get(t.id);
                  const effective = occ?.effective_status || t.status;
                  const drawSize = getTableDrawSize(t);
                  const elapsedLabel = occ?.active_reservation?.table_assigned_at
                    ? formatElapsedMinutes(Math.max(0, Math.floor((now - new Date(occ.active_reservation.table_assigned_at).getTime()) / 60000)))
                    : null;
                  const cls =
                    effective === "occupied"
                      ? "bg-red-500/20 border-red-500"
                      : effective === "blocked" || effective === "out_of_service"
                        ? "bg-yellow-500/20 border-yellow-500"
                        : "bg-emerald-500/10 border-emerald-500/40";

                  return (
                    <div
                      key={t.id}
                      className={`absolute select-none cursor-move border p-2 text-xs leading-tight whitespace-pre-line shadow-sm ${
                        t.shape === "round" ? "rounded-full text-center" : "rounded-2xl text-center"
                      } ${cls} ${selectedTableId === t.id ? "ring-2 ring-primary" : ""}`}
                      style={{
                        left: t.x,
                        top: t.y,
                        width: drawSize.width,
                        height: drawSize.height,
                        transform: `rotate(${t.rotation || 0}deg)`,
                      }}
                      onMouseDown={e => onTableMouseDown(e, t)}
                      onClick={e => {
                        e.stopPropagation();
                        setSelectedTableId(t.id);
                      }}
                      onDragOver={e => {
                        if (e.dataTransfer.types.includes("application/json")) e.preventDefault();
                      }}
                      onDrop={e => onDropAssign(e, t)}
                      title={occ?.active_reservation ? `Reserva: ${occ.active_reservation.code} • ${occ.active_reservation.customer_name}` : ""}
                    >
                      {t.name}
                      {"\n"}
                      {t.capacity}p
                      {t.mergeRole === "anchor" && t.groupId ? "\nAgrupada" : ""}
                      {elapsedLabel ? `\n${elapsedLabel}` : ""}
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-2">
          {pendingMerge ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-sm text-amber-900 shadow-sm">
              <div className="font-medium">Unir mesas?</div>
              <p className="mt-1 text-xs leading-5 text-amber-800">
                {pendingMerge.memberName} ficou perto de {pendingMerge.anchorName}. Confirme se deseja unir as duas mesas.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button className="rounded-xl" onClick={confirmPendingMerge}>
                  Unir mesas
                </Button>
                <Button variant="outline" className="rounded-xl" onClick={() => setPendingMerge(null)}>
                  Agora não
                </Button>
              </div>
            </div>
          ) : null}

          <Card className="border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Mesa selecionada</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {!selectedTable ? (
                <div className="text-sm text-muted-foreground">Clique em uma mesa para editar.</div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label>Codigo</Label>
                      <Input value={selectedTable.code} onChange={e => setLocalTables(prev => prev.map(x => (x.id === selectedTable.id ? { ...x, code: e.target.value } : x)))} />
                    </div>
                    <div>
                      <Label>Nome</Label>
                      <Input value={selectedTable.name} onChange={e => setLocalTables(prev => prev.map(x => (x.id === selectedTable.id ? { ...x, name: e.target.value } : x)))} />
                    </div>
                    <div>
                      <Label>Capacidade</Label>
                      <Input
                        type="number"
                        value={selectedTable.capacity}
                        onChange={e => setLocalTables(prev => prev.map(x => (x.id === selectedTable.id ? { ...x, capacity: Number(e.target.value) } : x)))}
                      />
                    </div>
                    <div>
                      <Label>Status</Label>
                      <Select
                        value={selectedTable.status}
                        onValueChange={v => setLocalTables(prev => prev.map(x => (x.id === selectedTable.id ? { ...x, status: v } : x)))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="available">Disponivel</SelectItem>
                          <SelectItem value="blocked">Bloqueada</SelectItem>
                          <SelectItem value="out_of_service">Fora de servico</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-2">
                      <Label>Forma</Label>
                      <Select
                        value={selectedTable.shape || "round"}
                        onValueChange={v => setLocalTables(prev => prev.map(x => (x.id === selectedTable.id ? { ...x, shape: v } : x)))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="round">Redonda</SelectItem>
                          <SelectItem value="rect">Quadrada</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {selectedTable.groupId && selectedTable.mergeRole === "anchor" ? (
                    <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
                      Esta mesa esta agrupada. A capacidade e a area sao calculadas pela uniao atual.
                    </div>
                  ) : null}

                  {selectedTableActiveReservation ? (
                    <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
                      <div className="font-medium text-foreground">Reserva ativa</div>
                      <div className="mt-1">
                        {selectedTableActiveReservation.customer_name} • {selectedTableActiveReservation.party_size}p
                      </div>
                      <div className="mt-1">
                        {selectedTableActiveReservation.code}
                        {selectedTableElapsedLabel ? ` • alocada há ${selectedTableElapsedLabel}` : ""}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex gap-2">
                    {selectedTable.groupId && selectedTable.mergeRole === "anchor" ? (
                      <Button variant="outline" className="flex-1" onClick={() => splitTable(selectedTable.id)}>
                        Separar mesas
                      </Button>
                    ) : null}
                    <Button variant="outline" className="flex-1" onClick={() => vacateTable(selectedTable.id)}>
                      Desocupar mesa
                    </Button>
                  </div>

                  <Button className="w-full" onClick={() => saveTable(selectedTable)}>
                    Salvar mesa
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Reservas do dia</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-xs text-muted-foreground">
                {selectedDate} • {dayReservations.length} reservas
              </div>
              <div className="space-y-2 max-h-[320px] overflow-auto pr-1">
                {dayReservations.map((reservation: any) => {
                  const tableName = reservation.tableId ? tableNameById.get(reservation.tableId) : null;
                  return (
                    <div key={reservation.id} className="rounded-md border bg-background p-2 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium truncate">
                            {formatTime(reservation.reservationTime)} • {reservation.customerName} ({reservation.partySize}p)
                          </div>
                          <div className="mt-1 truncate text-xs text-muted-foreground">
                            {reservation.code} • {reservation.status}
                            {tableName ? ` • Mesa: ${tableName}` : " • Sem mesa"}
                          </div>
                        </div>
                        <div className={`rounded-full border px-2 py-1 text-[11px] capitalize ${reservationStatusClass(reservation.status)}`}>
                          {reservation.status}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {!dayReservations.length ? <div className="text-sm text-muted-foreground">Sem reservas para essa data.</div> : null}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Arrastar e soltar</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-xs text-muted-foreground">
                Arraste um item e solte em cima de uma mesa no mapa (usa a data/hora selecionadas). As reservas do dia ficam no card acima.
              </div>
              <div className="space-y-2 max-h-[420px] overflow-auto pr-1">
                {assignables.map(a => (
                  <div
                    key={`${a.type}:${a.id}`}
                    className="rounded-md border p-2 text-sm bg-background hover:bg-muted/40 cursor-grab"
                    draggable
                    onDragStart={e => {
                      e.dataTransfer.setData("application/json", JSON.stringify({ source_type: a.type, source_id: a.id }));
                      e.dataTransfer.effectAllowed = "move";
                    }}
                  >
                    <div className="font-medium">{a.title}</div>
                    {a.sub ? <div className="text-xs text-muted-foreground">{a.sub}</div> : null}
                  </div>
                ))}
                {!assignables.length ? <div className="text-sm text-muted-foreground">Sem itens para alocar.</div> : null}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}






