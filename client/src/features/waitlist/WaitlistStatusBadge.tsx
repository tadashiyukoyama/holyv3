import { Badge } from "@/components/ui/badge";
import type { WaitlistStatus } from "./types";

interface WaitlistStatusBadgeProps {
  status: WaitlistStatus;
}

export function WaitlistStatusBadge({ status }: WaitlistStatusBadgeProps) {
  return (
    <Badge variant="secondary" className="rounded-full bg-slate-100 text-slate-700">
      {status}
    </Badge>
  );
}
