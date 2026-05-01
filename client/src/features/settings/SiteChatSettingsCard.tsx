import { ChannelSection, Field } from "./settingsPrimitives";
import { isEnabled, updateEnabled } from "./settingsHelpers";
import type { SettingsDraft } from "./types";

export default function SiteChatSettingsCard({
  draft,
  update,
}: {
  draft: SettingsDraft;
  update: (key: string, value: string) => void;
}) {
  return (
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
  );
}
