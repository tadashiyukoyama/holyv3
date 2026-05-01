export interface WhatsAppManagerItemProps {
  title: string;
  text: string;
  meta?: string;
}

export function WhatsAppManagerItem({ title, text, meta }: WhatsAppManagerItemProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/75 p-3 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="text-sm font-medium text-slate-950">{title}</div>
      <div className="mt-1 text-sm text-slate-600">{text}</div>
      {meta ? <div className="mt-2 text-[11px] uppercase tracking-[0.18em] text-slate-400">{meta}</div> : null}
    </div>
  );
}
