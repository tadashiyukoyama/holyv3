import { getBrandConfig, getBrandInitials } from "@/lib/branding";
import { Field, LogoUploadField } from "./settingsPrimitives";
import type { SettingsDraft } from "./types";

export default function BrandingSettingsCard({
  draft,
  brand,
  brandTextColor,
  brandInitials: brandInitialsProp,
  update,
}: {
  draft: SettingsDraft;
  brand: ReturnType<typeof getBrandConfig>;
  brandTextColor: string;
  brandInitials?: string;
  update: (key: string, value: string) => void;
}) {
  const brandInitials = brandInitialsProp || getBrandInitials(brand.displayName);

  return (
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
  );
}
