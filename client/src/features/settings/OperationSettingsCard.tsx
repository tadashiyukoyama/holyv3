import { Switch } from "@/components/ui/switch";
import { Field } from "./settingsPrimitives";
import { isEnabled, updateEnabled } from "./settingsHelpers";
import type { SettingsDraft } from "./types";

export default function OperationSettingsCard({
  draft,
  update,
}: {
  draft: SettingsDraft;
  update: (key: string, value: string) => void;
}) {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
      <div className="text-sm font-semibold text-slate-950">Horarios e capacidade</div>
      <div className="mt-1 text-sm text-slate-500">Esses campos alimentam as regras de reserva e ocupacao.</div>
      <div className="mt-4 grid gap-4">
        <Field label="Horario de abertura" value={draft.horario_abertura} onChange={value => update("horario_abertura", value)} type="time" helper="Reserva so entra dentro deste horario." />
        <Field label="Horario de fechamento" value={draft.horario_fechamento} onChange={value => update("horario_fechamento", value)} type="time" helper="Fecha a janela de atendimento." />
        <Field label="Tempo medio por mesa" value={draft.tempo_medio_mesa} onChange={value => update("tempo_medio_mesa", value)} type="number" helper="Usado na estimativa de ocupacao e disponibilidade." />
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-950">Reservas em Jundiai</div>
                <div className="text-sm text-slate-600">
                  Liga ou desliga novas reservas da Holy Water Jundiai no site e nos canais.
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-full border border-amber-200 bg-white px-3 py-2">
                <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                  {isEnabled(draft.jundiai_reservations_blocked) ? "Bloqueado" : "Ativo"}
                </span>
                <Switch
                  checked={!isEnabled(draft.jundiai_reservations_blocked)}
                  onCheckedChange={next => update("jundiai_reservations_blocked", updateEnabled(!next))}
                />
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-950">Reservas em SCS</div>
                <div className="text-sm text-slate-600">
                  Liga ou desliga novas reservas da Holy Water Sao Caetano do Sul no site e nos canais.
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-full border border-amber-200 bg-white px-3 py-2">
                <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                  {isEnabled(draft.scs_reservations_blocked) ? "Bloqueado" : "Ativo"}
                </span>
                <Switch
                  checked={!isEnabled(draft.scs_reservations_blocked)}
                  onCheckedChange={next => update("scs_reservations_blocked", updateEnabled(!next))}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
