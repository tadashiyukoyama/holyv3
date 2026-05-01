import { ChannelSection, Field } from "./settingsPrimitives";
import { getSettingsDefaultPublicWebhookUrl, isEnabled, updateEnabled } from "./settingsHelpers";
import type { SettingsDraft } from "./types";

export default function TelegramSettingsCard({
  draft,
  update,
}: {
  draft: SettingsDraft;
  update: (key: string, value: string) => void;
}) {
  return (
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
        placeholder={getSettingsDefaultPublicWebhookUrl("telegram") || "https://app.meugerenciador.pro/webhooks/messaging/telegram"}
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
  );
}
