import { Badge } from "@/components/ui/badge";

interface ReservationStatusBadgeProps {
  status: string;
}

export function ReservationStatusBadge({ status }: ReservationStatusBadgeProps) {
  return (
    <Badge variant="secondary" className="rounded-full border border-border/70 bg-slate-100 text-slate-700 capitalize">
      {status}
    </Badge>
  );
}
