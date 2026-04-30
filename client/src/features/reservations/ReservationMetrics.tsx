import { MetricCard } from "@/components/page-chrome";

interface ReservationMetricsProps {
  reservationsCount: number;
  confirmedCount: number;
  checkedInCount: number;
  pendingCount: number;
  unassignedCount: number;
}

export function ReservationMetrics({
  reservationsCount,
  confirmedCount,
  checkedInCount,
  pendingCount,
  unassignedCount,
}: ReservationMetricsProps) {
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
      <MetricCard label="Reservas" value={reservationsCount} hint="Agenda carregada para a data selecionada." tone="blue" />
      <MetricCard label="Confirmadas" value={confirmedCount} hint="Com mesa alocada." tone="emerald" />
      <MetricCard label="Chegadas" value={checkedInCount} hint="Aguardando alocação da mesa." tone="slate" />
      <MetricCard label="Pendentes" value={pendingCount} hint="Aguardando confirmação operacional." tone="amber" />
      <MetricCard label="Sem mesa" value={unassignedCount} hint="Ainda sem alocação nesta data." tone="rose" />
    </div>
  );
}
