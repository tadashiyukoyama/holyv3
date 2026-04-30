import { type Dispatch, type SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ReservationFormMode, ReservationFormState, ReservationRoom } from "./types";

interface ReservationFormProps {
  open: boolean;
  mode: ReservationFormMode;
  rooms: ReservationRoom[];
  form: ReservationFormState;
  setForm: Dispatch<SetStateAction<ReservationFormState>>;
  onOpenChange: (open: boolean) => void;
  onSave: () => void;
}

export function ReservationForm({ open, mode, rooms, form, setForm, onOpenChange, onSave }: ReservationFormProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "edit" ? "Editar reserva" : "Nova reserva"}</DialogTitle>
          <DialogDescription>Atualize os dados da reserva e salve quando terminar.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <Label>Unidade</Label>
            <Select value={form.roomId} onValueChange={value => setForm(f => ({ ...f, roomId: value }))}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a unidade" />
              </SelectTrigger>
              <SelectContent>
                {rooms.map(room => (
                  <SelectItem key={room.id} value={room.id}>
                    {room.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2">
            <Label>Data</Label>
            <Input type="date" value={form.reservationDate} onChange={e => setForm(f => ({ ...f, reservationDate: e.target.value }))} />
          </div>
          <div className="col-span-2">
            <Label>Cliente</Label>
            <Input value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))} />
          </div>
          <div className="col-span-2">
            <Label>Telefone</Label>
            <Input value={form.customerPhone} onChange={e => setForm(f => ({ ...f, customerPhone: e.target.value }))} />
          </div>
          <div>
            <Label>Hora</Label>
            <Input type="time" value={form.reservationTime} onChange={e => setForm(f => ({ ...f, reservationTime: e.target.value }))} />
          </div>
          <div>
            <Label>Pessoas</Label>
            <Input type="number" value={form.partySize} onChange={e => setForm(f => ({ ...f, partySize: Number(e.target.value) }))} />
          </div>
          <div className="col-span-2">
            <Label>Observacao</Label>
            <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          <Button onClick={onSave} disabled={!form.customerName.trim()}>
            {mode === "edit" ? "Atualizar" : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
