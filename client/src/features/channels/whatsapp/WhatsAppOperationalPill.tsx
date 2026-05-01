export interface WhatsAppOperationalPillProps {
  label: string;
  value: number;
  tone?: "neutral" | "amber" | "sky" | "rose";
}

export function WhatsAppOperationalPill({
  label,
  value,
  tone = "neutral",
}: WhatsAppOperationalPillProps) {
  const toneClass =
    tone === "amber"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : tone === "sky"
        ? "border-sky-200 bg-sky-50 text-sky-900"
        : tone === "rose"
          ? "border-rose-200 bg-rose-50 text-rose-900"
          : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <div className={`rounded-full border px-3 py-1.5 text-xs font-medium ${toneClass}`}>
      {label}: {value}
    </div>
  );
}
