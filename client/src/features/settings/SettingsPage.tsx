import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MetricCard, PageHeader } from "@/components/page-chrome";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { getBrandConfig, getBrandForeground, getBrandInitials } from "@/lib/branding";
import { useMessagingStatus, useSettings } from "@/hooks/useApi";
import { normalizeSettingsForClient } from "@shared/settingsSecrets";
import ChannelDiagnosticsCard from "./ChannelDiagnosticsCard";
import BrandingSettingsCard from "./BrandingSettingsCard";
import InstagramSettingsCard from "./InstagramSettingsCard";
import OperationSettingsCard from "./OperationSettingsCard";
import OpenAISettingsCard from "./OpenAISettingsCard";
import RestaurantSettingsCard from "./RestaurantSettingsCard";
import SiteChatSettingsCard from "./SiteChatSettingsCard";
import TelegramSettingsCard from "./TelegramSettingsCard";
import WhatsAppSettingsCard from "./WhatsAppSettingsCard";
import WebhookSettingsCard from "./WebhookSettingsCard";
import {
  DEFAULT_SETTINGS,
  clearStoredInstagramConfigDraft,
  getInstagramDraftSignature,
  getSettingsDefaultPublicWebhookUrl,
  isEnabled,
  mergeInstagramConfigDraft,
  normalizeInstagramConfigDraft,
  normalizeInstagramConfigPayload,
  readStoredInstagramConfigDraft,
  updateEnabled,
  writeStoredInstagramConfigDraft,
} from "./settingsHelpers";
import type { AnyRow, InstagramConfigDraft } from "./types";

export default function SettingsPage() {
  const { token } = useAuthLocal();
  const [, setLocation] = useLocation();
  const q = useSettings();
  const statusQ = useMessagingStatus();
  const [tab, setTab] = useState("operacao");
  const [draft, setDraft] = useState<Record<string, string>>(DEFAULT_SETTINGS);
  const [instagramConfigDraft, setInstagramConfigDraft] = useState<InstagramConfigDraft>(() =>
    normalizeInstagramConfigDraft(undefined, DEFAULT_SETTINGS)
  );
  const [instagramConfigDirty, setInstagramConfigDirty] = useState(false);
  const [instagramConfigSaving, setInstagramConfigSaving] = useState(false);
  const instagramConfigBootstrappedRef = useRef(false);
  const instagramConfigBaseSignatureRef = useRef<string | null>(null);

  useEffect(() => {
    if (q.data?.settings) {
      const nextDraft = { ...DEFAULT_SETTINGS, ...normalizeSettingsForClient(q.data.settings) };
      if (!nextDraft.whatsapp_webhook_url.trim()) {
        nextDraft.whatsapp_webhook_url = getSettingsDefaultPublicWebhookUrl("whatsapp");
      }
      if (!nextDraft.whatsapp_verify_token.trim() && nextDraft.whatsapp_webhook_secret.trim()) {
        nextDraft.whatsapp_verify_token = nextDraft.whatsapp_webhook_secret.trim();
      }
      if (!nextDraft.instagram_webhook_url.trim()) {
        nextDraft.instagram_webhook_url = getSettingsDefaultPublicWebhookUrl("instagram");
      }
      if (!nextDraft.telegram_webhook_url.trim()) {
        nextDraft.telegram_webhook_url = getSettingsDefaultPublicWebhookUrl("telegram");
      }
      setDraft(nextDraft);
    }
  }, [q.data]);

  useEffect(() => {
    if (!statusQ.data || instagramConfigDirty) return;
    const baseDraft = normalizeInstagramConfigDraft(statusQ.data, draft);
    const storedDraft = readStoredInstagramConfigDraft();
    const baseSignature = getInstagramDraftSignature(baseDraft);
    instagramConfigBaseSignatureRef.current = baseSignature;
    setInstagramConfigDraft(
      storedDraft && storedDraft.baseSignature === baseSignature
        ? mergeInstagramConfigDraft(baseDraft, storedDraft.draft)
        : baseDraft
    );
    instagramConfigBootstrappedRef.current = true;
  }, [statusQ.data, draft, instagramConfigDirty]);

  useEffect(() => {
    if (!instagramConfigBootstrappedRef.current || !instagramConfigBaseSignatureRef.current) return;
    writeStoredInstagramConfigDraft(instagramConfigDraft, instagramConfigBaseSignatureRef.current);
  }, [instagramConfigDraft, instagramConfigDirty]);

  useEffect(() => {
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (!tabParam) return;
    if (tabParam === "operacao" || tabParam === "restaurante" || tabParam === "canais") {
      setTab(tabParam);
    }
  }, []);

  function update(key: string, value: string) {
    setDraft(prev => ({ ...prev, [key]: value }));
  }

  async function salvar() {
    try {
      await apiFetch("/api/settings", { method: "POST", token, body: draft });
      toast.success("Configuracoes salvas");
      await Promise.all([q.refetch(), statusQ.refetch()]);
    } catch (error: any) {
      toast.error(error.message);
    }
  }

  async function recarregar() {
    clearStoredInstagramConfigDraft();
    instagramConfigBootstrappedRef.current = false;
    instagramConfigBaseSignatureRef.current = null;
    setInstagramConfigDirty(false);
    await Promise.all([q.refetch(), statusQ.refetch()]);
  }

  async function salvarInstagramMultiInstance() {
    setInstagramConfigSaving(true);
    try {
      await apiFetch("/api/messaging/channels/instagram", {
        method: "PATCH",
        token,
        body: {
          config: normalizeInstagramConfigPayload(instagramConfigDraft),
        },
      });
      toast.success("Estrutura do Instagram salva");
      setInstagramConfigDirty(false);
      instagramConfigBootstrappedRef.current = true;
      instagramConfigBaseSignatureRef.current = null;
      clearStoredInstagramConfigDraft();
      try {
        await statusQ.refetch();
      } catch (refetchError: any) {
        toast.error(refetchError?.message || "Estrutura salva, mas nao foi possivel recarregar agora");
      }
    } catch (error: any) {
      toast.error(error.message || "Nao foi possivel salvar a estrutura do Instagram");
    } finally {
      setInstagramConfigSaving(false);
    }
  }

  const enabledChannels = [
    ["whatsapp", draft.whatsapp_enabled],
    ["instagram", draft.instagram_enabled],
    ["telegram", draft.telegram_enabled],
    ["site chat", draft.site_chat_enabled],
  ].filter(([, enabled]) => isEnabled(enabled as string));
  const diagnostics = (statusQ.data?.diagnostics || []) as AnyRow[];
  const instagramInstances = instagramConfigDraft.instances;
  const instagramDefaultInstanceKey = instagramConfigDraft.defaultInstanceKey;
  const connectedChannels = diagnostics.filter((item: AnyRow) => item.liveStatus === "connected");
  const operationalChannelCount = diagnostics.length ? connectedChannels.length : enabledChannels.length;
  const webhookSecretReady = draft.webhook_ingest_secret.trim().length > 0;

  const brand = getBrandConfig(draft);
  const brandTextColor = getBrandForeground(brand.primaryColor);
  const brandInitials = getBrandInitials(brand.displayName);

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        eyebrow="Central unificada"
        title="Configuracoes"
        description="Horarios, dados do restaurante, marca e credenciais dos canais em uma tela so."
        meta={webhookSecretReady ? "Webhook publico protegido" : "Webhook publico sem segredo"}
        actions={
          <>
            <Button variant="outline" onClick={recarregar} className="rounded-xl border-slate-200 bg-white/80 text-slate-700 shadow-sm">
              Recarregar
            </Button>
            <Button onClick={salvar} className="rounded-xl bg-slate-950 text-white shadow-sm hover:bg-slate-800">
              Salvar tudo
            </Button>
            <Button variant="ghost" onClick={() => setLocation("/atendimento")} className="rounded-xl text-slate-700 hover:bg-amber-50 hover:text-slate-950">
              Abrir atendimento
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Marca" value={brand.displayName} hint="Nome mostrado no app." tone="blue" />
        <MetricCard label="Horários" value={`${draft.horario_abertura} - ${draft.horario_fechamento}`} hint="Usado nas regras de reserva." tone="emerald" />
        <MetricCard label="Canais conectados" value={operationalChannelCount} hint="Receberam mensagem real da Meta ou do canal." tone="amber" />
        <MetricCard label="Tempo médio" value={`${draft.tempo_medio_mesa} min`} hint="Base para ocupacao de mesas." tone="rose" />
      </div>

      <section className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <TabsList className="grid w-full grid-cols-3 bg-slate-100/80 xl:max-w-2xl">
              <TabsTrigger value="operacao">Operacao</TabsTrigger>
              <TabsTrigger value="restaurante">Restaurante</TabsTrigger>
              <TabsTrigger value="canais">Canais</TabsTrigger>
            </TabsList>
            <Badge variant="secondary" className="w-fit rounded-full bg-slate-100 text-slate-700">
              {q.isLoading ? "Carregando..." : "Pronto para salvar"}
            </Badge>
          </div>

          {tab === "operacao" ? (
            <div className="mt-6">
              <OperationSettingsCard draft={draft} update={update} />
            </div>
          ) : null}

          {tab === "restaurante" ? (
            <div className="mt-6 space-y-4">
              <BrandingSettingsCard
                draft={draft}
                brand={brand}
                brandTextColor={brandTextColor}
                brandInitials={brandInitials}
                update={update}
              />
              <RestaurantSettingsCard draft={draft} update={update} />
            </div>
          ) : null}

          {tab === "canais" ? (
            <div className="mt-6 space-y-4">
              <ChannelDiagnosticsCard
                diagnostics={diagnostics}
                enabledChannelsCount={enabledChannels.length}
                webhookSecretReady={webhookSecretReady}
                busy={statusQ.isFetching}
                onRetest={async () => {
                  try {
                    await statusQ.refetch();
                    toast.success("Diagnostico revalidado");
                  } catch (error: any) {
                    toast.error(error.message);
                  }
                }}
              />

              <OpenAISettingsCard draft={draft} update={update} />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 px-3 py-1 text-slate-700">
                  Estrutura normalizada: {instagramInstances.length} instancia(s)
                </Badge>
                <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 px-3 py-1 text-slate-700">
                  Padrão atual: {instagramDefaultInstanceKey || "nenhum"}
                </Badge>
              </div>

              <InstagramSettingsCard
                config={instagramConfigDraft}
                defaultInstanceKey={instagramConfigDraft.defaultInstanceKey}
                onDefaultInstanceKeyChange={next => {
                  instagramConfigBootstrappedRef.current = true;
                  setInstagramConfigDirty(true);
                  setInstagramConfigDraft(prev => ({ ...prev, defaultInstanceKey: next }));
                }}
                onChange={next => {
                  instagramConfigBootstrappedRef.current = true;
                  setInstagramConfigDirty(true);
                  setInstagramConfigDraft(next);
                }}
                onSave={salvarInstagramMultiInstance}
                onReload={async () => {
                  setInstagramConfigDirty(false);
                  await statusQ.refetch();
                  toast.success("Estrutura do Instagram recarregada");
                }}
                dirty={instagramConfigDirty}
                saving={instagramConfigSaving}
              />

              <WebhookSettingsCard draft={draft} update={update} />
              <WhatsAppSettingsCard draft={draft} update={update} />
              <TelegramSettingsCard draft={draft} update={update} />
              <SiteChatSettingsCard draft={draft} update={update} />
            </div>
          ) : null}
        </Tabs>
      </section>
    </div>
  );
}
