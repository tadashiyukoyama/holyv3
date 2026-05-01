import { Field } from "./settingsPrimitives";
import type { SettingsDraft } from "./types";

export default function WebhookSettingsCard({
  draft,
  update,
}: {
  draft: SettingsDraft;
  update: (key: string, value: string) => void;
}) {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-slate-50/70 p-4 shadow-sm">
      <div className="text-sm font-semibold text-slate-950">Seguranca de webhooks</div>
      <div className="mt-1 text-sm text-slate-500">
        Este segredo protege integrações internas e bridges que publicam mensagens no app. Não é o token de verificação da Meta.
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Field
          label="Segredo compartilhado de ingestão"
          value={draft.webhook_ingest_secret}
          onChange={value => update("webhook_ingest_secret", value)}
          placeholder="Segredo para os webhooks publicos"
          type="password"
          autoComplete="new-password"
          helper="Use este valor apenas em integrações internas ou bridges."
        />
      </div>
    </section>
  );
}
