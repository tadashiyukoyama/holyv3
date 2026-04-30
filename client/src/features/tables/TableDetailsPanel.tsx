import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { TableOccupancy, TableRecord } from "./types";

interface TableDetailsPanelProps {
  selectedTable: TableRecord | null;
  activeReservation: TableOccupancy["active_reservation"] | null;
  elapsedLabel: string | null;
  onCodeChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onCapacityChange: (value: number) => void;
  onStatusChange: (value: string) => void;
  onShapeChange: (value: string) => void;
  onSplit: () => void;
  onVacate: () => void;
  onSave: () => void;
}

export function TableDetailsPanel({
  selectedTable,
  activeReservation,
  elapsedLabel,
  onCodeChange,
  onNameChange,
  onCapacityChange,
  onStatusChange,
  onShapeChange,
  onSplit,
  onVacate,
  onSave,
}: TableDetailsPanelProps) {
  return (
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
                <Input value={selectedTable.code} onChange={e => onCodeChange(e.target.value)} />
              </div>
              <div>
                <Label>Nome</Label>
                <Input value={selectedTable.name} onChange={e => onNameChange(e.target.value)} />
              </div>
              <div>
                <Label>Capacidade</Label>
                <Input type="number" value={selectedTable.capacity} onChange={e => onCapacityChange(Number(e.target.value))} />
              </div>
              <div>
                <Label>Status</Label>
                <Select value={selectedTable.status} onValueChange={onStatusChange}>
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
                <Select value={selectedTable.shape || "round"} onValueChange={onShapeChange}>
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

            {activeReservation ? (
              <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
                <div className="font-medium text-foreground">Reserva ativa</div>
                <div className="mt-1">
                  {activeReservation.customer_name} • {activeReservation.party_size}p
                </div>
                <div className="mt-1">
                  {activeReservation.code}
                  {elapsedLabel ? ` • alocada há ${elapsedLabel}` : ""}
                </div>
              </div>
            ) : null}

            <div className="flex gap-2">
              {selectedTable.groupId && selectedTable.mergeRole === "anchor" ? (
                <Button variant="outline" className="flex-1" onClick={onSplit}>
                  Separar mesas
                </Button>
              ) : null}
              <Button variant="outline" className="flex-1" onClick={onVacate}>
                Desocupar mesa
              </Button>
            </div>

            <Button className="w-full" onClick={onSave}>
              Salvar mesa
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
