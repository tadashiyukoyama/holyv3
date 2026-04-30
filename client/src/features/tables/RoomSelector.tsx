import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { RoomRecord } from "./types";

interface RoomSelectorProps {
  rooms: RoomRecord[];
  roomId: string | null;
  selectedDate: string;
  selectedTime: string;
  onRoomChange: (value: string) => void;
  onDateChange: (value: string) => void;
  onTimeChange: (value: string) => void;
  onRefreshStatus: () => void;
  onCreateTable: () => void;
  onClearSelection: () => void;
}

export function RoomSelector({
  rooms,
  roomId,
  selectedDate,
  selectedTime,
  onRoomChange,
  onDateChange,
  onTimeChange,
  onRefreshStatus,
  onCreateTable,
  onClearSelection,
}: RoomSelectorProps) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-56">
        <Label>Salão</Label>
        <Select value={roomId || ""} onValueChange={onRoomChange}>
          <SelectTrigger>
            <SelectValue placeholder="Selecione" />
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
        <Label>Data</Label>
        <Input type="date" value={selectedDate} onChange={e => onDateChange(e.target.value)} />
      </div>
      <div>
        <Label>Hora</Label>
        <Input type="time" value={selectedTime} onChange={e => onTimeChange(e.target.value)} />
      </div>
      <Button variant="outline" onClick={onRefreshStatus}>
        Status automatico
      </Button>
      <Button variant="outline" onClick={onCreateTable} disabled={!roomId}>
        Criar mesa
      </Button>
      <Button variant="outline" onClick={onClearSelection}>
        Limpar selecao
      </Button>
    </div>
  );
}
