import { type Dispatch, type SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { WaitlistFormState, WaitlistRoom } from "./types";

interface WaitlistFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rooms: WaitlistRoom[];
  form: WaitlistFormState;
  setForm: Dispatch<SetStateAction<WaitlistFormState>>;
  onSave: () => void;
}

export function WaitlistForm({ open, onOpenChange, rooms, form, setForm, onSave }: WaitlistFormProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo cliente na fila</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <div>
            <Label>Unidade</Label>
            <Select value={form.roomId} onValueChange={value => setForm(current => ({ ...current, roomId: value }))}>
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
          <div>
            <Label>Nome</Label>
            <Input value={form.customerName} onChange={e => setForm(current => ({ ...current, customerName: e.target.value }))} />
          </div>
          <div>
            <Label>Telefone</Label>
            <Input value={form.customerPhone} onChange={e => setForm(current => ({ ...current, customerPhone: e.target.value }))} />
          </div>
          <div>
            <Label>Pessoas</Label>
            <Input
              type="number"
              value={form.partySize}
              onChange={e => setForm(current => ({ ...current, partySize: Number(e.target.value) }))}
            />
          </div>
          <div>
            <Label>Observação</Label>
            <Input value={form.notes} onChange={e => setForm(current => ({ ...current, notes: e.target.value }))} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={onSave} disabled={!form.customerName.trim()}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
