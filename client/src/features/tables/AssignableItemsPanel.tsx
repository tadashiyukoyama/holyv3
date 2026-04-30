import type { DragEvent } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AssignableItem } from "./types";

interface AssignableItemsPanelProps {
  items: AssignableItem[];
  onDragStartItem: (event: DragEvent<HTMLDivElement>, item: AssignableItem) => void;
}

export function AssignableItemsPanel({ items, onDragStartItem }: AssignableItemsPanelProps) {
  return (
    <Card className="border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Arrastar e soltar</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="text-xs text-muted-foreground">
          Arraste um item e solte em cima de uma mesa no mapa (usa a data/hora selecionadas). As reservas do dia ficam no card acima.
        </div>
        <div className="max-h-[420px] space-y-2 overflow-auto pr-1">
          {items.map(item => (
            <div
              key={`${item.type}:${item.id}`}
              className="cursor-grab rounded-md border bg-background p-2 text-sm hover:bg-muted/40"
              draggable
              onDragStart={e => onDragStartItem(e, item)}
            >
              <div className="font-medium">{item.title}</div>
              {item.sub ? <div className="text-xs text-muted-foreground">{item.sub}</div> : null}
            </div>
          ))}
          {!items.length ? <div className="text-sm text-muted-foreground">Sem itens para alocar.</div> : null}
        </div>
      </CardContent>
    </Card>
  );
}
