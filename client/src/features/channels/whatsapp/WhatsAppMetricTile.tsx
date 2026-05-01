import type { ComponentType } from "react";

export interface WhatsAppMetricTileProps {
  label: string;
  value: string | number;
  detail?: string;
  icon: ComponentType<{ className?: string }>;
}

export function WhatsAppMetricTile({ label, value, detail, icon: Icon }: WhatsAppMetricTileProps) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white/75 p-4 shadow-sm transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">{label}</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{value}</div>
          {detail ? <div className="mt-1 text-xs text-slate-600">{detail}</div> : null}
        </div>
        <div className="rounded-2xl bg-amber-100/80 p-2 text-amber-900">
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
