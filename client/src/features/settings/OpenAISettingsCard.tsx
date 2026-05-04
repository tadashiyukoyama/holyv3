import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Field } from "./settingsPrimitives";
import type { SettingsDraft } from "./types";

const MODEL_OPTIONS = [
  "gpt-4o-mini",
  "gpt-4o",
  "gpt-4.1-mini",
  "gpt-4.1",
] as const;

const CUSTOM_MODEL_VALUE = "__custom__";

export default function OpenAISettingsCard({
  draft,
  update,
}: {
  draft: SettingsDraft;
  update: (key: string, value: string) => void;
}) {
  const currentModel = draft.openai_model?.trim() || "gpt-4o-mini";
  const isPresetModel = MODEL_OPTIONS.includes(currentModel as (typeof MODEL_OPTIONS)[number]);
  const [modelChoice, setModelChoice] = useState(isPresetModel ? currentModel : CUSTOM_MODEL_VALUE);
  const [customModelDraft, setCustomModelDraft] = useState(currentModel);

  useEffect(() => {
    setModelChoice(isPresetModel ? currentModel : CUSTOM_MODEL_VALUE);
    if (!isPresetModel) {
      setCustomModelDraft(currentModel);
    }
  }, [currentModel, isPresetModel]);

  return (
    <section className="rounded-[28px] border border-violet-200 bg-violet-50/70 p-4 shadow-sm">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-sm font-semibold text-slate-950">OpenAI</div>
          <div className="mt-1 text-sm text-slate-500">
            Configure a chave e o modelo usados pelos fluxos de IA do app.
          </div>
        </div>
        <div className="rounded-full border border-violet-200 bg-white px-3 py-2 text-xs uppercase tracking-[0.18em] text-violet-700">
          Admin only
        </div>
      </div>

      <Separator className="my-4" />

      <div className="grid gap-4 xl:grid-cols-2">
        <Field
          label="OpenAI API key"
          value={draft.openai_api_key}
          onChange={value => update("openai_api_key", value)}
          placeholder="sk-..."
          type="password"
          autoComplete="new-password"
          helper="A chave fica mascarada ao recarregar o painel e segue a redacao do backend."
        />

        <div className="space-y-2">
          <Label className="text-sm font-medium text-slate-950">Modelo OpenAI</Label>
          <Select
            value={modelChoice}
            onValueChange={value => {
              if (value === CUSTOM_MODEL_VALUE) {
                setModelChoice(CUSTOM_MODEL_VALUE);
                setCustomModelDraft(currentModel);
                update("openai_model", currentModel);
                return;
              }
              setModelChoice(value);
              update("openai_model", value);
            }}
          >
            <SelectTrigger className="h-11 rounded-2xl border-slate-200 bg-white">
              <SelectValue placeholder="Selecione um modelo" />
            </SelectTrigger>
            <SelectContent>
              {MODEL_OPTIONS.map(option => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
              <SelectItem value={CUSTOM_MODEL_VALUE}>Outro modelo / personalizado</SelectItem>
            </SelectContent>
          </Select>
          <div className="text-xs text-slate-500">
            O padrão atual do LAB e <span className="font-mono text-slate-700">gpt-4o-mini</span>. Se precisar de
            um modelo diferente, selecione a opcao personalizada e digite abaixo.
          </div>
          {modelChoice === CUSTOM_MODEL_VALUE ? (
            <Field
              label="Modelo personalizado"
              value={customModelDraft}
              onChange={value => {
                setCustomModelDraft(value);
                update("openai_model", value);
              }}
              placeholder="gpt-4o-mini"
              helper="Use o nome tecnico do modelo que deseja salvar no LAB."
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
