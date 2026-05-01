import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { getSettingsDefaultPublicWebhookUrl } from "./settingsHelpers";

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

export function Field({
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

export function ChannelSection({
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
  children: ReactNode;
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

export function LogoUploadField({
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
