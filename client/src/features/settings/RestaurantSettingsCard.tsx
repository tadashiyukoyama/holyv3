import { Field } from "./settingsPrimitives";
import type { SettingsDraft } from "./types";

export default function RestaurantSettingsCard({
  draft,
  update,
}: {
  draft: SettingsDraft;
  update: (key: string, value: string) => void;
}) {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
      <div className="text-sm font-semibold text-slate-950">Perfil do restaurante</div>
      <div className="mt-1 text-sm text-slate-500">Os canais usam estes dados para responder ao cliente com contexto.</div>
      <div className="mt-4 grid gap-4">
        <Field label="Nome do restaurante" value={draft.restaurant_name} onChange={value => update("restaurant_name", value)} placeholder="Nome do restaurante" />
        <Field label="Nome do chef" value={draft.restaurant_chef} onChange={value => update("restaurant_chef", value)} placeholder="Chef responsavel" />
        <Field label="Localizacao" value={draft.restaurant_location} onChange={value => update("restaurant_location", value)} placeholder="Endereco, bairro ou ponto de referencia" />
        <Field
          label="Facebook"
          value={draft.facebook_url}
          onChange={value => update("facebook_url", value)}
          placeholder="https://www.facebook.com/..."
          helper="Link publico exibido no site para a pagina da marca."
        />
        <Field label="Estrutura" value={draft.restaurant_structure} onChange={value => update("restaurant_structure", value)} placeholder="Salao, area externa, lounge, privado..." multiline helper="Conte como o espaco e organizado." />
        <Field label="Proximos eventos" value={draft.restaurant_events} onChange={value => update("restaurant_events", value)} placeholder="Happy hour, jantar tematico, musica ao vivo..." multiline helper="A central usa isso para responder perguntas." />
        <Field label="Observacoes internas" value={draft.restaurant_notes} onChange={value => update("restaurant_notes", value)} placeholder="Regras, promoções, observacoes do time..." multiline helper="Fica salvo como contexto para a equipe." />
      </div>
    </section>
  );
}
