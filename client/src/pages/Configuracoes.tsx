import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ChannelBadge } from "@/components/ChannelBadge";
import { MetricCard, PageHeader } from "@/components/page-chrome";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { useMessagingStatus, useSettings } from "@/hooks/useApi";
import { getBrandConfig, getBrandForeground, getBrandInitials } from "@/lib/branding";
import { decodeSecretSettingValue, normalizeSettingsForClient } from "@shared/settingsSecrets";
import { buildHolywaterPublicWebhookUrl } from "@shared/runtimeUrls";

type AnyRow = Record<string, any>;
type InstagramInstanceDraft = {
  instanceKey: string;
  houseKey: string;
  username: string;
  businessAccountId: string;
  accessToken: string;
  appSecret: string;
  webhookUrl: string;
  enabled: boolean;
};

type InstagramConfigDraft = {
  defaultInstanceKey: string;
  instances: InstagramInstanceDraft[];
};

type StoredInstagramConfigDraft = {
  baseSignature: string;
  draft: InstagramConfigDraft;
};

const DEFAULT_SETTINGS: Record<string, string> = {
  horario_abertura: "10:00",
  horario_fechamento: "23:00",
  tempo_medio_mesa: "60",
  jundiai_reservations_blocked: "false",
  scs_reservations_blocked: "false",
  brand_name: "",
  brand_logo_url: "",
  brand_primary_color: "#2563eb",
  brand_secondary_color: "#0f172a",
  brand_accent_color: "#f59e0b",
  restaurant_name: "",
  restaurant_chef: "",
  restaurant_structure: "",
  restaurant_location: "",
  restaurant_events: "",
  restaurant_notes: "",
  webhook_ingest_secret: "",
  whatsapp_enabled: "true",
  whatsapp_phone_number: "",
  whatsapp_phone_number_id: "",
  whatsapp_access_token: "",
  whatsapp_business_account_id: "",
  whatsapp_webhook_url: getDefaultPublicWebhookUrl("whatsapp"),
  whatsapp_webhook_secret: "",
  whatsapp_verify_token: "",
  whatsapp_app_secret: "",
  instagram_enabled: "true",
  instagram_username: "",
  instagram_access_token: "",
  instagram_business_account_id: "",
  instagram_webhook_url: getDefaultPublicWebhookUrl("instagram"),
  instagram_webhook_secret: "",
  instagram_app_secret: "",
  facebook_url: "",
  telegram_enabled: "true",
  telegram_bot_token: "",
  telegram_chat_id: "",
  telegram_webhook_url: getDefaultPublicWebhookUrl("telegram"),
  site_chat_enabled: "true",
  site_chat_widget_key: "",
  site_chat_webhook_url: "",
};

function isEnabled(value?: string) {
  return value === "true" || value === "1" || value === "on";
}

function updateEnabled(value: boolean) {
  return value ? "true" : "false";
}

function getDefaultPublicWebhookUrl(channelCode: "whatsapp" | "instagram" | "telegram") {
  if (typeof window === "undefined") return buildHolywaterPublicWebhookUrl(channelCode);
  return `${window.location.origin}/webhooks/messaging/${channelCode}`;
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  helper,
  multiline = false,
  inputClassName = "",
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  type?: string;
  helper?: string;
  multiline?: boolean;
  inputClassName?: string;
  autoComplete?: string;
}) {
  const baseInputClassName = `rounded-2xl border-slate-200 bg-white ${inputClassName}`.trim();
  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-slate-950">{label}</Label>
      {multiline ? (
        <Textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-h-[110px] rounded-2xl border-slate-200 bg-white"
        />
      ) : (
        <Input
          type={type}
          autoComplete={autoComplete}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className={baseInputClassName}
        />
      )}
      {helper ? <div className="text-xs text-slate-500">{helper}</div> : null}
    </div>
  );
}

function ChannelSection({
  title,
  description,
  enabled,
  onEnabledChange,
  children,
}: {
  title: string;
  description: string;
  enabled: boolean;
  onEnabledChange: (next: boolean) => void;
  children: any;
}) {
  return (
    <section className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-base font-semibold text-slate-950">{title}</div>
          <div className="mt-1 text-sm text-slate-500">{description}</div>
        </div>
        <div className="flex items-center gap-3 rounded-full border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="text-xs uppercase tracking-[0.18em] text-slate-500">Ativo</span>
          <Switch checked={enabled} onCheckedChange={onEnabledChange} />
        </div>
      </div>
      <Separator className="my-4" />
      <div className="grid gap-4 xl:grid-cols-2">{children}</div>
    </section>
  );
}

const MAX_LOGO_EDGE = 512;

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Nao foi possivel ler o arquivo"));
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }
      reject(new Error("Nao foi possivel processar o arquivo"));
    };
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Nao foi possivel carregar a imagem"));
    image.src = src;
  });
}

async function normalizeLogoFile(file: File) {
  const original = await readFileAsDataUrl(file);
  if (file.type === "image/svg+xml") return original;

  try {
    const image = await loadImage(original);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) return original;

    const scale = Math.min(1, MAX_LOGO_EDGE / Math.max(width, height));
    const nextWidth = Math.max(1, Math.round(width * scale));
    const nextHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = nextWidth;
    canvas.height = nextHeight;
    const context = canvas.getContext("2d");
    if (!context) return original;

    context.clearRect(0, 0, nextWidth, nextHeight);
    context.drawImage(image, 0, 0, nextWidth, nextHeight);
    return canvas.toDataURL("image/webp", 0.92);
  } catch {
    return original;
  }
}

function LogoUploadField({
  label,
  value,
  onChange,
  helper,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  helper?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleFile(nextFile: File | null | undefined) {
    if (!nextFile) return;
    setBusy(true);
    try {
      const normalized = await normalizeLogoFile(nextFile);
      onChange(normalized);
      toast.success("Logo carregado");
    } catch (error: any) {
      toast.error(error?.message || "Nao foi possivel carregar o logo");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-slate-950">{label}</Label>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.svg"
        className="hidden"
        onChange={async event => {
          const nextFile = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          await handleFile(nextFile);
        }}
      />
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              {value ? (
                <img src={value} alt="Preview do logo" className="h-full w-full object-contain p-1" />
              ) : (
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">Logo</div>
              )}
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-950">
                {value ? "Logo salvo" : "Nenhum logo enviado"}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {value
                  ? "O app usa esta imagem na marca do restaurante."
                  : "Envie um arquivo PNG, JPG, WebP ou SVG."}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => inputRef.current?.click()} disabled={busy}>
              {busy ? "Processando..." : value ? "Trocar logo" : "Enviar logo"}
            </Button>
            {value ? (
              <Button type="button" variant="ghost" onClick={() => onChange("")}>
                Remover
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      {helper ? <div className="text-xs text-slate-500">{helper}</div> : null}
    </div>
  );
}

const DIAGNOSTIC_KEY_LABELS: Record<string, Record<string, string>> = {
  whatsapp: {
    phoneNumber: "Número comercial",
    phoneNumberId: "Phone number ID",
    accessToken: "Access token",
    businessAccountId: "WABA / Business account ID",
    webhookUrl: "Webhook URL",
    verifyToken: "Token de verificação",
    webhookSecret: "Segredo interno",
    appSecret: "App secret",
  },
  instagram: {
    username: "Usuario",
    accessToken: "Access token",
    businessAccountId: "Business account ID",
    webhookUrl: "Webhook URL",
    appSecret: "App secret",
  },
  telegram: {
    botToken: "Bot token",
    chatId: "Chat ID",
    webhookUrl: "Webhook URL",
  },
  site_chat: {
    widgetKey: "Widget key",
    webhookUrl: "Webhook URL",
  },
};

function formatDiagnosticKey(channelCode: string, key: string) {
  return DIAGNOSTIC_KEY_LABELS[channelCode]?.[key] || key;
}

const SAO_PAULO_TIME_ZONE = "America/Sao_Paulo";
const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: SAO_PAULO_TIME_ZONE,
});

function formatDiagnosticDateTime(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return dateTimeFormatter.format(date);
}

function createLegacyInstagramInstanceDraft(input: Record<string, string>, houseKey: string, instanceKey: string): InstagramInstanceDraft {
  return {
    instanceKey,
    houseKey,
    username: input.instagram_username ?? "",
    businessAccountId: input.instagram_business_account_id ?? "",
    accessToken: decodeSecretSettingValue(input.instagram_access_token),
    appSecret: decodeSecretSettingValue(input.instagram_app_secret),
    webhookUrl: input.instagram_webhook_url ?? getDefaultPublicWebhookUrl("instagram"),
    enabled: isEnabled(input.instagram_enabled),
  };
}

function createEmptyInstagramInstanceDraft(houseKey: string, instanceKey: string): InstagramInstanceDraft {
  return {
    instanceKey,
    houseKey,
    username: "",
    businessAccountId: "",
    accessToken: "",
    appSecret: "",
    webhookUrl: getDefaultPublicWebhookUrl("instagram"),
    enabled: false,
  };
}

function normalizeInstagramInstanceDraft(
  instance: AnyRow | undefined,
  fallback: InstagramInstanceDraft
): InstagramInstanceDraft {
  if (!instance) return fallback;
  return {
    instanceKey: typeof instance.instanceKey === "string" && instance.instanceKey.trim() ? instance.instanceKey : fallback.instanceKey,
    houseKey: typeof instance.houseKey === "string" && instance.houseKey.trim() ? instance.houseKey : fallback.houseKey,
    username: typeof instance.username === "string" ? instance.username : fallback.username,
    businessAccountId: typeof instance.businessAccountId === "string" ? instance.businessAccountId : fallback.businessAccountId,
    accessToken: typeof instance.accessToken === "string" ? instance.accessToken : fallback.accessToken,
    appSecret: typeof instance.appSecret === "string" ? instance.appSecret : fallback.appSecret,
    webhookUrl: typeof instance.webhookUrl === "string" ? instance.webhookUrl : fallback.webhookUrl,
    enabled: typeof instance.enabled === "boolean" ? instance.enabled : Boolean(instance.enabled),
  };
}

function normalizeInstagramConfigDraft(
  statusData: AnyRow | undefined,
  draft: Record<string, string>
): InstagramConfigDraft {
  const normalized = statusData?.instagramInstances;
  const statusInstances = Array.isArray(normalized?.instances) ? normalized.instances : [];

  const scsFallback = createLegacyInstagramInstanceDraft(draft, "scs", "instagram_scs");
  const jundiaiFallback = createEmptyInstagramInstanceDraft("jundiai", "instagram_jundiai");
  const statusByKey = new Map<string, AnyRow>();
  const statusByHouse = new Map<string, AnyRow>();
  for (const instance of statusInstances as AnyRow[]) {
    if (typeof instance.instanceKey === "string" && instance.instanceKey.trim()) {
      statusByKey.set(instance.instanceKey.trim(), instance);
    }
    if (typeof instance.houseKey === "string" && instance.houseKey.trim()) {
      statusByHouse.set(instance.houseKey.trim().toLowerCase(), instance);
    }
  }

  const scsInstance = normalizeInstagramInstanceDraft(
    statusByKey.get("instagram_scs") ?? statusByHouse.get("scs"),
    scsFallback
  );
  const jundiaiInstance = normalizeInstagramInstanceDraft(
    statusByKey.get("instagram_jundiai") ?? statusByHouse.get("jundiai"),
    jundiaiFallback
  );

  return {
    defaultInstanceKey: typeof normalized?.defaultInstanceKey === "string" && normalized.defaultInstanceKey.trim()
      ? normalized.defaultInstanceKey.trim()
      : "instagram_scs",
    instances: [scsInstance, jundiaiInstance],
  };
}

function normalizeInstagramConfigPayload(config: InstagramConfigDraft) {
  return {
    defaultInstanceKey: config.defaultInstanceKey,
    instances: config.instances.map(instance => ({
      instanceKey: instance.instanceKey.trim(),
      houseKey: instance.houseKey.trim() || null,
      username: instance.username.trim(),
      businessAccountId: instance.businessAccountId.trim(),
      accessToken: instance.accessToken.trim(),
      appSecret: instance.appSecret.trim(),
      webhookUrl: instance.webhookUrl.trim(),
      enabled: instance.enabled,
    })),
  };
}

function mergeInstagramConfigDraft(base: InstagramConfigDraft, overlay: InstagramConfigDraft | null | undefined): InstagramConfigDraft {
  if (!overlay) return base;

  const overlayByKey = new Map<string, InstagramInstanceDraft>();
  for (const instance of overlay.instances) {
    if (instance.instanceKey.trim()) {
      overlayByKey.set(instance.instanceKey.trim(), instance);
    }
  }

  return {
    defaultInstanceKey: overlay.defaultInstanceKey?.trim() || base.defaultInstanceKey,
    instances: base.instances.map((baseInstance, index) => {
      const overlayInstance =
        overlayByKey.get(baseInstance.instanceKey.trim()) ??
        overlay.instances[index] ??
        null;

      if (!overlayInstance) return baseInstance;

      return {
        ...baseInstance,
        instanceKey: overlayInstance.instanceKey?.trim() || baseInstance.instanceKey,
        houseKey: overlayInstance.houseKey?.trim() || baseInstance.houseKey,
        username: overlayInstance.username?.trim() ? overlayInstance.username : baseInstance.username,
        businessAccountId: overlayInstance.businessAccountId?.trim() ? overlayInstance.businessAccountId : baseInstance.businessAccountId,
        accessToken: overlayInstance.accessToken?.trim() ? overlayInstance.accessToken : baseInstance.accessToken,
        appSecret: overlayInstance.appSecret?.trim() ? overlayInstance.appSecret : baseInstance.appSecret,
        webhookUrl: overlayInstance.webhookUrl?.trim() ? overlayInstance.webhookUrl : baseInstance.webhookUrl,
        enabled: typeof overlayInstance.enabled === "boolean" ? overlayInstance.enabled : baseInstance.enabled,
      };
    }),
  };
}

const INSTAGRAM_CONFIG_DRAFT_STORAGE_KEY = "holywater.instagram.multi_instance.draft";

function hashText(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function computeInstagramConfigSignature(config: InstagramConfigDraft) {
  return hashText(
    JSON.stringify({
      defaultInstanceKey: config.defaultInstanceKey,
      instances: config.instances.map(instance => ({
        instanceKey: instance.instanceKey.trim(),
        houseKey: instance.houseKey.trim(),
        username: instance.username.trim(),
        businessAccountId: instance.businessAccountId.trim(),
        accessToken: instance.accessToken.trim(),
        appSecret: instance.appSecret.trim(),
        webhookUrl: instance.webhookUrl.trim(),
        enabled: instance.enabled,
      })),
    })
  );
}

function sanitizeStoredInstagramInstanceDraft(value: unknown, fallback: InstagramInstanceDraft): InstagramInstanceDraft {
  const record = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return {
    instanceKey: typeof record.instanceKey === "string" && record.instanceKey.trim() ? record.instanceKey.trim() : fallback.instanceKey,
    houseKey: typeof record.houseKey === "string" ? record.houseKey.trim() : fallback.houseKey,
    username: typeof record.username === "string" ? record.username : fallback.username,
    businessAccountId: typeof record.businessAccountId === "string" ? record.businessAccountId : fallback.businessAccountId,
    accessToken: typeof record.accessToken === "string" ? record.accessToken : fallback.accessToken,
    appSecret: typeof record.appSecret === "string" ? record.appSecret : fallback.appSecret,
    webhookUrl: typeof record.webhookUrl === "string" ? record.webhookUrl : fallback.webhookUrl,
    enabled: typeof record.enabled === "boolean" ? record.enabled : fallback.enabled,
  };
}

function readStoredInstagramConfigDraft(): StoredInstagramConfigDraft | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(INSTAGRAM_CONFIG_DRAFT_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredInstagramConfigDraft> | Partial<InstagramConfigDraft> | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (!("baseSignature" in parsed) || typeof (parsed as StoredInstagramConfigDraft).baseSignature !== "string") return null;
    const baseSignature = (parsed as StoredInstagramConfigDraft).baseSignature.trim();
    const draftSource =
      "draft" in parsed && parsed.draft && typeof parsed.draft === "object"
        ? (parsed.draft as Partial<InstagramConfigDraft>)
        : null;
    if (!baseSignature || !draftSource || !Array.isArray(draftSource.instances) || !draftSource.instances.length) return null;
    const hasAnyMeaningfulValue = draftSource.instances.some(instance => {
      if (!instance || typeof instance !== "object" || Array.isArray(instance)) return false;
      return Object.values(instance as Record<string, unknown>).some(value => {
        if (typeof value === "string") return value.trim().length > 0;
        return Boolean(value);
      });
    });
    if (!hasAnyMeaningfulValue) return null;
    const fallbackScs = createLegacyInstagramInstanceDraft(DEFAULT_SETTINGS, "scs", "instagram_scs");
    const fallbackJundiai = createEmptyInstagramInstanceDraft("jundiai", "instagram_jundiai");
    return {
      baseSignature,
      draft: {
        defaultInstanceKey:
          typeof draftSource.defaultInstanceKey === "string" && draftSource.defaultInstanceKey.trim()
            ? draftSource.defaultInstanceKey.trim()
            : "instagram_scs",
        instances: draftSource.instances.map((instance, index) =>
          sanitizeStoredInstagramInstanceDraft(instance, index === 0 ? fallbackScs : fallbackJundiai)
        ),
      },
    };
  } catch {
    return null;
  }
}

function writeStoredInstagramConfigDraft(config: InstagramConfigDraft, baseSignature: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    INSTAGRAM_CONFIG_DRAFT_STORAGE_KEY,
    JSON.stringify({
      baseSignature,
      draft: config,
    } satisfies StoredInstagramConfigDraft)
  );
}

function clearStoredInstagramConfigDraft() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(INSTAGRAM_CONFIG_DRAFT_STORAGE_KEY);
}

function ChannelDiagnosticCard({
  diagnostic,
  onRetest,
  busy,
}: {
  diagnostic: any;
  onRetest: () => void;
  busy?: boolean;
}) {
  const statusLabel = diagnostic.status === "ready" ? "Pronto" : diagnostic.status === "disabled" ? "Desativado" : "Falta config";
  const statusClass =
    diagnostic.status === "ready"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : diagnostic.status === "disabled"
        ? "border-slate-200 bg-slate-100 text-slate-600"
        : "border-amber-200 bg-amber-50 text-amber-900";
  const liveStatusLabel =
    diagnostic.liveStatus === "connected"
      ? "Conectado à Meta"
      : diagnostic.liveStatus === "awaiting_event"
        ? "Configurado, aguardando evento"
        : diagnostic.liveStatus === "needs_config"
          ? "Falta config"
          : "Desativado";
  const liveStatusClass =
    diagnostic.liveStatus === "connected"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : diagnostic.liveStatus === "awaiting_event"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : diagnostic.liveStatus === "needs_config"
          ? "border-rose-200 bg-rose-50 text-rose-900"
          : "border-slate-200 bg-slate-100 text-slate-600";
  const lastInboundLabel = formatDiagnosticDateTime(diagnostic.lastInboundAt);
  const lastMessageLabel = formatDiagnosticDateTime(diagnostic.lastMessageAt);

  return (
    <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <ChannelBadge code={diagnostic.code} />
          <div className="mt-3 text-sm font-semibold text-slate-950">{diagnostic.name}</div>
          <div className="mt-1 text-xs text-slate-500">Provider: {diagnostic.provider}</div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Badge variant="outline" className={`rounded-full ${statusClass}`}>
            {statusLabel}
          </Badge>
          <Badge variant="outline" className={`rounded-full ${liveStatusClass}`}>
            {liveStatusLabel}
          </Badge>
        </div>
      </div>

      <div className="mt-4 grid gap-3 text-sm text-slate-700">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Estado operacional</div>
          <div className="mt-1 font-medium text-slate-950">{diagnostic.enabled ? "Ativo no painel" : "Desativado no painel"}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Campos obrigatorios</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {diagnostic.requiredKeys?.length ? (
              diagnostic.requiredKeys.map((key: string) => {
                const missing = diagnostic.missingKeys?.includes(key);
                return (
                  <Badge
                    key={key}
                    variant="secondary"
                    className={missing ? "border border-rose-200 bg-rose-50 text-rose-800" : "border border-emerald-200 bg-emerald-50 text-emerald-900"}
                  >
                    {formatDiagnosticKey(diagnostic.code, key)}
                  </Badge>
                );
              })
            ) : (
              <Badge variant="secondary" className="border border-slate-200 bg-slate-50 text-slate-600">
                Sem campos mapeados
              </Badge>
            )}
          </div>
        </div>
        <div className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Sinal real</div>
          <div className="font-medium text-slate-950">
            {diagnostic.lastInboundAt ? "Mensagem inbound recebida" : "Nenhuma mensagem inbound ainda"}
          </div>
          <div className="text-xs text-slate-500">
            {diagnostic.activity?.inboundConversationCount
              ? `${diagnostic.activity.inboundConversationCount} conversa(s) com entrada real`
              : "Aguardando o primeiro evento real da Meta."}
          </div>
          <div className="text-xs text-slate-500">
            Última entrada real: {lastInboundLabel || "nenhuma"}
          </div>
          <div className="text-xs text-slate-500">
            Última atividade: {lastMessageLabel || "nenhuma"}
          </div>
        </div>
      </div>

      {diagnostic.missingKeys?.length ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Faltando: {diagnostic.missingKeys.map((key: string) => formatDiagnosticKey(diagnostic.code, key)).join(", ")}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          Configuracao completa para este canal.
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
          {diagnostic.ready ? "Pronto para operar" : diagnostic.enabled ? "Pendente de config" : "Canal desligado"}
        </div>
        <Button type="button" variant="outline" onClick={onRetest} disabled={busy} className="rounded-full border-slate-200 bg-white">
          Revalidar
        </Button>
      </div>
    </div>
  );
}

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
            Cada unidade tem sua propia configuracao. SCS pode continuar ativa enquanto Jundiai fica pronta.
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
                placeholder="Token da Meta"
                type="password"
                autoComplete="new-password"
                helper="Token emitido para esta conta."
              />
              <Field
                label="App secret"
                value={instance.appSecret}
                onChange={value => updateInstance(index, { appSecret: value })}
                placeholder="App secret"
                type="password"
                autoComplete="new-password"
                helper="Usado na validação da assinatura quando necessário."
              />
              <Field
                label="Webhook URL"
                value={instance.webhookUrl}
                onChange={value => updateInstance(index, { webhookUrl: value })}
                placeholder={getDefaultPublicWebhookUrl("instagram") || "https://..."}
                helper="Pode ser compartilhado entre instâncias se o webhook for unico."
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Configuracoes() {
  const { token } = useAuthLocal();
  const [, setLocation] = useLocation();
  const q = useSettings();
  const statusQ = useMessagingStatus();
  const [tab, setTab] = useState("operacao");
  const [draft, setDraft] = useState<Record<string, string>>(DEFAULT_SETTINGS);
  const [instagramConfigDraft, setInstagramConfigDraft] = useState<InstagramConfigDraft>(() => normalizeInstagramConfigDraft(undefined, DEFAULT_SETTINGS));
  const [instagramConfigDirty, setInstagramConfigDirty] = useState(false);
  const [instagramConfigSaving, setInstagramConfigSaving] = useState(false);
  const instagramConfigBootstrappedRef = useRef(false);
  const instagramConfigBaseSignatureRef = useRef<string | null>(null);

  useEffect(() => {
    if (q.data?.settings) {
      const nextDraft = { ...DEFAULT_SETTINGS, ...normalizeSettingsForClient(q.data.settings) };
      if (!nextDraft.whatsapp_webhook_url.trim()) {
        nextDraft.whatsapp_webhook_url = getDefaultPublicWebhookUrl("whatsapp");
      }
      if (!nextDraft.whatsapp_verify_token.trim() && nextDraft.whatsapp_webhook_secret.trim()) {
        nextDraft.whatsapp_verify_token = nextDraft.whatsapp_webhook_secret.trim();
      }
      if (!nextDraft.instagram_webhook_url.trim()) {
        nextDraft.instagram_webhook_url = getDefaultPublicWebhookUrl("instagram");
      }
      if (!nextDraft.telegram_webhook_url.trim()) {
        nextDraft.telegram_webhook_url = getDefaultPublicWebhookUrl("telegram");
      }
      setDraft(nextDraft);
    }
  }, [q.data]);

  useEffect(() => {
    if (!statusQ.data || instagramConfigDirty) return;
    const baseDraft = normalizeInstagramConfigDraft(statusQ.data as AnyRow, draft);
    const storedDraft = readStoredInstagramConfigDraft();
    const baseSignature = computeInstagramConfigSignature(baseDraft);
    instagramConfigBaseSignatureRef.current = baseSignature;
    setInstagramConfigDraft(storedDraft && storedDraft.baseSignature === baseSignature ? mergeInstagramConfigDraft(baseDraft, storedDraft.draft) : baseDraft);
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
  const readyChannels = diagnostics.filter((item: AnyRow) => item.ready);
  const pendingChannels = diagnostics.filter((item: AnyRow) => item.status === "needs_config");
  const disabledChannels = diagnostics.filter((item: AnyRow) => item.status === "disabled");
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
            <div className="mt-6 grid gap-4 xl:grid-cols-2">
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

              <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
                <div className="text-sm font-semibold text-slate-950">Regras visiveis para o time</div>
                <div className="mt-1 text-sm text-slate-500">Resumo do que a operacao precisa lembrar todo dia.</div>
                <div className="mt-4 space-y-3 text-sm text-slate-700">
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">Reserva fora do horario retorna bloqueio automatico.</div>
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">
                    SCS pode ser bloqueada temporariamente no painel sem afetar Jundiai.
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">
                    Jundiai e SCS agora podem ser ativadas ou desativadas separadamente.
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">Reservas acima de 10 pessoas geram alerta para o gerente.</div>
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">Alertas nao bloqueiam a persistencia da reserva.</div>
                  <div className="rounded-2xl border border-slate-200 bg-white/80 p-3">A mesa ideal entra na confirmacao quando existir capacidade.</div>
                </div>
              </section>
            </div>
          ) : null}

          {tab === "restaurante" ? (
            <div className="mt-6 space-y-4">
              <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
                <div className="text-sm font-semibold text-slate-950">Marca e identidade</div>
                <div className="mt-1 text-sm text-slate-500">Esses campos definem a cara do restaurante no painel, no atendimento e nas telas futuras.</div>
                <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
                  <div className="grid gap-4 xl:grid-cols-2">
                    <Field label="Nome da marca" value={draft.brand_name} onChange={value => update("brand_name", value)} placeholder="Nome da marca" helper="Se vazio, o app usa o nome do restaurante." />
                    <LogoUploadField
                      label="Upload do logo"
                      value={draft.brand_logo_url}
                      onChange={value => update("brand_logo_url", value)}
                      helper="O arquivo fica salvo nas configuracoes e o app mostra a sigla se estiver vazio."
                    />
                    <Field
                      label="Cor principal"
                      value={draft.brand_primary_color}
                      onChange={value => update("brand_primary_color", value)}
                      type="color"
                      inputClassName="h-12 p-1"
                      helper="Usada no shell, destaques e estados ativos."
                    />
                    <Field
                      label="Cor secundaria"
                      value={draft.brand_secondary_color}
                      onChange={value => update("brand_secondary_color", value)}
                      type="color"
                      inputClassName="h-12 p-1"
                      helper="Apoia o gradiente e os detalhes do tema."
                    />
                    <Field
                      label="Cor de destaque"
                      value={draft.brand_accent_color}
                      onChange={value => update("brand_accent_color", value)}
                      type="color"
                      inputClassName="h-12 p-1"
                      helper="Usada em badges, avisos e reforcos visuais."
                    />
                  </div>

                  <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Preview da marca</div>
                    <div
                      className="mt-3 rounded-3xl border border-white/30 p-4 shadow-sm"
                      style={{
                        background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.secondaryColor})`,
                        color: brandTextColor,
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/15 ring-1 ring-white/25">
                          {brand.logoUrl ? (
                            <img src={brand.logoUrl} alt={brand.displayName} className="h-full w-full object-contain p-1" />
                          ) : (
                            <span className="text-sm font-semibold uppercase tracking-[0.18em]">{brandInitials}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs uppercase tracking-[0.18em] opacity-80">Marca salva</div>
                          <div className="truncate text-lg font-semibold">{brand.displayName}</div>
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
                        <span className="rounded-full bg-white/15 px-3 py-1">{brand.primaryColor}</span>
                        <span className="rounded-full bg-white/15 px-3 py-1">{brand.accentColor}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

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
            </div>
          ) : null}

          {tab === "canais" ? (
            <div className="mt-6 space-y-4">
              <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-950">Diagnostico operacional</div>
                    <div className="mt-1 text-sm text-slate-500">Mostra o que esta pronto, o que falta e o que precisa ser revalidado.</div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await statusQ.refetch();
                        toast.success("Diagnostico revalidado");
                      } catch (error: any) {
                        toast.error(error.message);
                      }
                    }}
                    className="rounded-full border-slate-200 bg-white"
                  >
                    Revalidar canais
                  </Button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">Prontos</div>
                    <div className="mt-2 text-lg font-semibold text-slate-950">{readyChannels.length}</div>
                    <div className="mt-1 text-xs text-slate-500">{diagnostics.length || enabledChannels.length} canais avaliados</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">Com pendencia</div>
                    <div className="mt-2 text-lg font-semibold text-slate-950">{pendingChannels.length}</div>
                    <div className="mt-1 text-xs text-slate-500">Faltam credenciais ou webhook</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">Desativados</div>
                    <div className="mt-2 text-lg font-semibold text-slate-950">{disabledChannels.length}</div>
                    <div className="mt-1 text-xs text-slate-500">Canais desligados no painel</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-800/80">Webhook publico</div>
                    <div className="mt-2 text-lg font-semibold text-slate-950">{webhookSecretReady ? "Configurado" : "Ausente"}</div>
                    <div className="mt-1 text-xs text-slate-500">Protecao da entrada publica</div>
                  </div>
                </div>

                  <div className="mt-4 grid gap-4 xl:grid-cols-2">
                    {diagnostics.length ? (
                      diagnostics.map((diagnostic: AnyRow) => (
                        <ChannelDiagnosticCard
                          key={diagnostic.code}
                        diagnostic={diagnostic}
                        busy={statusQ.isFetching}
                        onRetest={async () => {
                          try {
                            await statusQ.refetch();
                            toast.success(`${diagnostic.name} revalidado`);
                          } catch (error: any) {
                            toast.error(error.message);
                          }
                        }}
                        />
                      ))
                    ) : (
                      <div className="rounded-[24px] border border-dashed border-slate-200 bg-white p-4 text-sm text-slate-500">
                        Carregando diagnostico dos canais...
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 px-3 py-1 text-slate-700">
                      Estrutura normalizada: {instagramInstances.length} instancia(s)
                    </Badge>
                    <Badge variant="outline" className="rounded-full border-slate-200 bg-slate-50 px-3 py-1 text-slate-700">
                      Padrão atual: {instagramDefaultInstanceKey || "nenhum"}
                    </Badge>
                  </div>
                  <div className="mt-4">
                    <InstagramInstanceEditor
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
                    />
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      onClick={salvarInstagramMultiInstance}
                      disabled={instagramConfigSaving}
                      className="rounded-full bg-slate-950 text-white hover:bg-slate-800"
                    >
                      {instagramConfigSaving ? "Salvando..." : "Salvar estrutura Instagram"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={async () => {
                        setInstagramConfigDirty(false);
                        await statusQ.refetch();
                        toast.success("Estrutura do Instagram recarregada");
                      }}
                      className="rounded-full border-slate-200 bg-white"
                    >
                      Recarregar estrutura
                    </Button>
                    {instagramConfigDirty ? (
                      <Badge variant="secondary" className="rounded-full border border-amber-200 bg-amber-50 text-amber-900">
                        Alteracoes nao salvas
                      </Badge>
                    ) : null}
                  </div>
                  </section>

              <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-4">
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

              <ChannelSection
                title="WhatsApp"
                description="Credenciais da Meta, webhook publico e identificadores do numero."
                enabled={isEnabled(draft.whatsapp_enabled)}
                onEnabledChange={next => update("whatsapp_enabled", updateEnabled(next))}
              >
                <Field
                  label="Número comercial"
                  value={draft.whatsapp_phone_number}
                  onChange={value => update("whatsapp_phone_number", value)}
                  placeholder="55 11 99999-9999"
                  helper="Opcional. Numero exibido no painel para referencia humana."
                />
                <Field
                  label="Phone number ID"
                  value={draft.whatsapp_phone_number_id}
                  onChange={value => update("whatsapp_phone_number_id", value)}
                  placeholder="123456789012345"
                  helper="ID do numero no WhatsApp Business. Nao e o numero comercial."
                />
                <Field
                  label="Access token"
                  value={draft.whatsapp_access_token}
                  onChange={value => update("whatsapp_access_token", value)}
                  placeholder="Token da Meta"
                  type="password"
                  autoComplete="new-password"
                  helper="Cole o token do sistema Meta / Graph API."
                />
                <Field
                  label="WABA / Business account ID"
                  value={draft.whatsapp_business_account_id}
                  onChange={value => update("whatsapp_business_account_id", value)}
                  placeholder="ID da conta"
                  helper="Usado pelo provider e pelas rotinas de diagnostico."
                />
                <Field
                  label="Webhook URL"
                  value={draft.whatsapp_webhook_url}
                  onChange={value => update("whatsapp_webhook_url", value)}
                  placeholder={getDefaultPublicWebhookUrl("whatsapp") || "https://app.meugerenciador.pro/webhooks/messaging/whatsapp"}
                  helper="URL publica fornecida pelo app. Cole esta rota no painel da Meta."
                />
                <Field
                  label="Token de verificação"
                  value={draft.whatsapp_verify_token}
                  onChange={value => update("whatsapp_verify_token", value)}
                  placeholder="Token definido por voce"
                  type="password"
                  autoComplete="new-password"
                  helper="Use o mesmo valor no painel da Meta e aqui no app."
                />
                <Field
                  label="App secret"
                  value={draft.whatsapp_app_secret}
                  onChange={value => update("whatsapp_app_secret", value)}
                  placeholder="App secret da Meta"
                  type="password"
                  autoComplete="new-password"
                  helper="Opcional. Se preenchido, valida o X-Hub-Signature-256."
                />
                <div className="xl:col-span-2">
                  <Field
                    label="Prompt automatico"
                    value={draft.whatsapp_prompt}
                    onChange={value => update("whatsapp_prompt", value)}
                    placeholder="Como o WhatsApp deve responder, qual tom usar e o que priorizar"
                    multiline
                    helper="Usado pela resposta automatica do canal WhatsApp."
                  />
                </div>
              </ChannelSection>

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

              <ChannelSection
                title="Telegram"
                description="Canal interno do gerente para alertas, tarefas e documentos."
                enabled={isEnabled(draft.telegram_enabled)}
                onEnabledChange={next => update("telegram_enabled", updateEnabled(next))}
              >
                <Field
                  label="Bot token"
                  value={draft.telegram_bot_token}
                  onChange={value => update("telegram_bot_token", value)}
                  placeholder="Token do bot"
                  type="password"
                  autoComplete="new-password"
                  helper="Cole aqui o token gerado no @BotFather."
                />
                <Field
                  label="Chat id"
                  value={draft.telegram_chat_id}
                  onChange={value => update("telegram_chat_id", value)}
                  placeholder="Chat privado do gerente"
                  helper="Pode ser o id do chat, grupo ou canal de destino."
                />
                <Field
                  label="Webhook URL"
                  value={draft.telegram_webhook_url}
                  onChange={value => update("telegram_webhook_url", value)}
                  placeholder={getDefaultPublicWebhookUrl("telegram") || "https://app.meugerenciador.pro/webhooks/messaging/telegram"}
                  helper="Se ficar vazio, o sistema usa a URL pública da VPS automaticamente."
                />
                <div className="xl:col-span-2">
                  <Field
                    label="Prompt do assistente"
                    value={draft.telegram_prompt}
                    onChange={value => update("telegram_prompt", value)}
                    placeholder="Instrucoes do assistente do gerente no Telegram"
                    multiline
                    helper="Usado como contexto do assistente interno do gerente."
                  />
                </div>
              </ChannelSection>

              <ChannelSection
                title="Site chat"
                description="Widget ou provedor embedado no site oficial do restaurante."
                enabled={isEnabled(draft.site_chat_enabled)}
                onEnabledChange={next => update("site_chat_enabled", updateEnabled(next))}
              >
                <Field label="Widget key" value={draft.site_chat_widget_key} onChange={value => update("site_chat_widget_key", value)} placeholder="Chave do widget" />
                <Field label="Webhook URL" value={draft.site_chat_webhook_url} onChange={value => update("site_chat_webhook_url", value)} placeholder="https://..." />
                <div className="xl:col-span-2">
                  <Field
                    label="Prompt automatico"
                    value={draft.site_chat_prompt}
                    onChange={value => update("site_chat_prompt", value)}
                    placeholder="Como o chat do site deve responder e conduzir a conversa"
                    multiline
                    helper="Usado pela resposta automatica do chat do site."
                  />
                </div>
              </ChannelSection>
            </div>
          ) : null}
        </Tabs>
      </section>
    </div>
  );
}





