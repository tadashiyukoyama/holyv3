import { Button } from "@/components/ui/button";
import type { PendingMergeState } from "./types";

interface PendingMergeNoticeProps {
  pendingMerge: PendingMergeState | null;
  onConfirm: () => void;
  onDismiss: () => void;
}

export function PendingMergeNotice({ pendingMerge, onConfirm, onDismiss }: PendingMergeNoticeProps) {
  if (!pendingMerge) return null;

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-sm text-amber-900 shadow-sm">
      <div className="font-medium">Unir mesas?</div>
      <p className="mt-1 text-xs leading-5 text-amber-800">
        {pendingMerge.memberName} ficou perto de {pendingMerge.anchorName}. Confirme se deseja unir as duas mesas.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button className="rounded-xl" onClick={onConfirm}>
          Unir mesas
        </Button>
        <Button variant="outline" className="rounded-xl" onClick={onDismiss}>
          Agora não
        </Button>
      </div>
    </div>
  );
}
