export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatTime(value: string | null | undefined) {
  return String(value || "").slice(0, 5);
}

export function formatElapsedMinutes(totalMinutes: number) {
  if (!Number.isFinite(totalMinutes) || totalMinutes < 0) return null;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes} min`;
  return `${hours}h${String(minutes).padStart(2, "0")}`;
}

export function buildElapsedLabel(now: number, assignedAt?: string | null) {
  if (!assignedAt) return null;
  const startedAt = new Date(assignedAt).getTime();
  if (!Number.isFinite(startedAt)) return null;
  return formatElapsedMinutes(Math.max(0, Math.floor((now - startedAt) / 60000)));
}
