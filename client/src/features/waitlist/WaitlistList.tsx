import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, SectionCard } from "@/components/page-chrome";
import { WaitlistStatusBadge } from "./WaitlistStatusBadge";
import type { WaitlistRecord, WaitlistRoom } from "./types";

interface WaitlistListProps {
  entries: WaitlistRecord[];
  rooms: WaitlistRoom[];
  isLoading: boolean;
  onMarkContacted: (id: string) => void;
  onCancel: (id: string) => void;
  onAddClient: () => void;
}

function roomNameById(rooms: WaitlistRoom[], roomId?: string | null) {
  if (!roomId) return null;
  return rooms.find(room => room.id === roomId)?.name || null;
}

export function WaitlistList({ entries, rooms, isLoading, onMarkContacted, onCancel, onAddClient }: WaitlistListProps) {
  return (
    <SectionCard
      title="Fila operacional"
      description="Clientes da fila com controles de contato e cancelamento."
      actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{entries.length} visíveis</Badge>}
    >
      <div className="space-y-3">
        {isLoading ? <div className="text-sm text-muted-foreground">Carregando...</div> : null}

        {!isLoading && entries.length ? (
          entries.map(entry => {
            const currentRoomName = roomNameById(rooms, entry.roomId);
            return (
              <div
                key={entry.id}
                className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm transition-colors hover:bg-background md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="truncate font-medium text-foreground">
                      {entry.customerName} ({entry.partySize}p)
                    </div>
                    <WaitlistStatusBadge status={entry.status} />
                  </div>
                  <div className="text-xs leading-5 text-muted-foreground">
                    {entry.roomId ? `Unidade: ${currentRoomName || "?"} • ` : ""}
                    {entry.customerPhone ? entry.customerPhone : "Sem telefone"} {entry.notes ? `• ${entry.notes}` : ""}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 md:justify-end">
                  <Button variant="outline" onClick={() => onMarkContacted(entry.id)}>
                    Contatado
                  </Button>
                  <Button variant="outline" onClick={() => onCancel(entry.id)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            );
          })
        ) : null}

        {!isLoading && !entries.length ? (
          <EmptyState
            title="Sem clientes ativos na fila"
            description="Quando houver pessoas aguardando, elas aparecem aqui com as ações rápidas de contato e cancelamento."
            action={<Button onClick={onAddClient}>Adicionar cliente</Button>}
          />
        ) : null}
      </div>
    </SectionCard>
  );
}
