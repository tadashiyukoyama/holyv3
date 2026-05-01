import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Field } from "./settingsPrimitives";
import { getSettingsDefaultPublicWebhookUrl } from "./settingsHelpers";
import type { InstagramConfigDraft, InstagramInstanceDraft } from "./types";

function InstagramInstanceEditor({
  config,
  onChange,
  defaultInstanceKey,
  onDefaultInstanceKeyChange,
}: {
  config: InstagramConfigDraft;
  onChange: (next: InstagramConfigDraft) => void;
  defaultInstanceKey: string;
  onDefaultInstanceKeyChange: (next: string) => void;
}) {
  function updateInstance(index: number, patch: Partial<InstagramInstanceDraft>) {
    onChange({
      ...config,
      instances: config.instances.map((instance, currentIndex) =>
        currentIndex === index ? { ...instance, ...patch } : instance
      ),
    });
  }

  function setInstanceEnabled(index: number, enabled: boolean) {
    updateInstance(index, { enabled });
  }

  return (
    <section className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-sm font-semibold text-slate-950">Instagram multi-instancia</div>
          <div className="mt-1 text-sm text-slate-500">
            Cada unidade tem sua propria configuracao. SCS pode continuar ativa enquanto Jundiai fica pronta.
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="text-xs uppercase tracking-[0.18em] text-slate-500">Padrao</span>
          <select
            value={defaultInstanceKey}
            onChange={event => onDefaultInstanceKeyChange(event.target.value)}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-700 outline-none"
          >
            {config.instances.map(instance => (
              <option key={instance.instanceKey} value={instance.instanceKey}>
                {instance.instanceKey}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {config.instances.map((instance, index) => (
          <div key={instance.instanceKey} className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-950">{instance.instanceKey}</div>
                <div className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-500">
                  {instance.houseKey || "sem unidade"}
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-white px-3 py-2">
                <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                  {instance.enabled ? "Ativo" : "Desligado"}
                </span>
                <Switch checked={instance.enabled} onCheckedChange={next => setInstanceEnabled(index, next)} />
              </div>
            </div>

            <div className="mt-4 grid gap-3">
              <Field
                label="Username"
                value={instance.username}
                onChange={value => updateInstance(index, { username: value })}
                placeholder="@conta"
                helper="Conta profissional que recebe os eventos."
              />
              <Field
                label="Business account ID"
                value={instance.businessAccountId}
                onChange={value => updateInstance(index, { businessAccountId: value })}
                placeholder="1784..."
                helper="ID da conta profissional associada à instância."
              />
              <Field
                label="Access token"
                value={instance.accessToken}
                onChange={value => updateInstance(index, { accessToken: value })}
                placeholder="Deixe em branco para manter"
                type="password"
                autoComplete="new-password"
                helper="Deixe em branco para manter o valor salvo no backend."
              />
              <Field
                label="App secret"
                value={instance.appSecret}
                onChange={value => updateInstance(index, { appSecret: value })}
                placeholder="Deixe em branco para manter"
                type="password"
                autoComplete="new-password"
                helper="Deixe em branco para manter o valor salvo no backend."
              />
              <Field
                label="Webhook URL"
                value={instance.webhookUrl}
                onChange={value => updateInstance(index, { webhookUrl: value })}
                placeholder={getSettingsDefaultPublicWebhookUrl("instagram") || "https://..."}
                helper="Pode ser compartilhado entre instâncias se o webhook for unico."
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function InstagramSettingsCard({
  config,
  defaultInstanceKey,
  onChange,
  onDefaultInstanceKeyChange,
  onSave,
  onReload,
  dirty,
  saving,
}: {
  config: InstagramConfigDraft;
  defaultInstanceKey: string;
  onChange: (next: InstagramConfigDraft) => void;
  onDefaultInstanceKeyChange: (next: string) => void;
  onSave: () => void;
  onReload: () => void;
  dirty: boolean;
  saving: boolean;
}) {
  return (
    <>
      <section className="rounded-[28px] border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="text-sm font-semibold text-slate-950">Instagram legado</div>
            <div className="mt-1 text-sm text-slate-500">
              Mantido apenas por compatibilidade interna com a conta SCS atual.
            </div>
          </div>
          <Badge variant="outline" className="rounded-full border-amber-200 bg-white px-3 py-1 text-amber-900">
            Editavel somente no editor acima
          </Badge>
        </div>
        <div className="mt-4 rounded-2xl border border-amber-200 bg-white p-4 text-sm text-slate-700">
          O editor oficial de Instagram agora e o bloco multi-instancia acima. Ele salva SCS e Jundiai sem
          sobrescrever a conta ativa por acidente.
        </div>
      </section>

      <div className="mt-4 rounded-[28px] border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 px-3 py-1 text-slate-700">
            Estrutura normalizada: {config.instances.length} instancia(s)
          </Badge>
          <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 px-3 py-1 text-slate-700">
            Padrão atual: {defaultInstanceKey || "nenhum"}
          </Badge>
        </div>
        <div className="mt-4">
          <InstagramInstanceEditor
            config={config}
            defaultInstanceKey={defaultInstanceKey}
            onDefaultInstanceKeyChange={onDefaultInstanceKeyChange}
            onChange={onChange}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="rounded-full bg-slate-950 text-white hover:bg-slate-800"
          >
            {saving ? "Salvando..." : "Salvar estrutura Instagram"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onReload}
            className="rounded-full border-slate-200 bg-white"
          >
            Recarregar estrutura
          </Button>
          {dirty ? (
            <Badge variant="secondary" className="rounded-full border border-amber-200 bg-amber-50 text-amber-900">
              Alteracoes nao salvas
            </Badge>
          ) : null}
        </div>
      </div>
    </>
  );
}
