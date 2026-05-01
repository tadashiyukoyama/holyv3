import { ChannelSection, Field } from "./settingsPrimitives";
import { getSettingsDefaultPublicWebhookUrl, isEnabled, updateEnabled } from "./settingsHelpers";
import type { SettingsDraft } from "./types";

export default function WhatsAppSettingsCard({
  draft,
  update,
}: {
  draft: SettingsDraft;
  update: (key: string, value: string) => void;
}) {
  return (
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
        placeholder={getSettingsDefaultPublicWebhookUrl("whatsapp") || "https://app.meugerenciador.pro/webhooks/messaging/whatsapp"}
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
  );
}
