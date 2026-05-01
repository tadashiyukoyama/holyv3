export interface WhatsAppRestaurantCardProps {
  restaurantName: string;
  chefName: string;
  openingHours: string;
  restaurantLocation: string;
}

export function WhatsAppRestaurantCard({
  restaurantName,
  chefName,
  openingHours,
  restaurantLocation,
}: WhatsAppRestaurantCardProps) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
      <div className="text-sm font-semibold text-slate-950">Resumo do restaurante</div>
      <div className="mt-3 space-y-3 text-sm text-slate-700">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Nome</div>
          <div className="mt-1 font-medium text-slate-950">{restaurantName}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Chef</div>
          <div className="mt-1 font-medium text-slate-950">{chefName}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Horario</div>
          <div className="mt-1 font-medium text-slate-950">{openingHours}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Localizacao</div>
          <div className="mt-1 font-medium text-slate-950">{restaurantLocation}</div>
        </div>
      </div>
    </div>
  );
}
