import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { toast } from "sonner";
import { APP_LOGIN_TITLE, APP_LOGO_URL, APP_NAME } from "@/lib/app-brand";

export default function Login() {
  const { login } = useAuthLocal();
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("holy@adm");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = APP_LOGIN_TITLE;
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,0.12),transparent_28%),radial-gradient(circle_at_top_right,rgba(14,165,233,0.08),transparent_22%),linear-gradient(180deg,rgba(255,255,255,0.96),rgba(248,250,252,1))]" />
      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-8 px-4 py-8 lg:grid-cols-[1.08fr_0.92fr] lg:px-8">
        <section className="hidden flex-col justify-between rounded-[2rem] border border-border/70 bg-card/80 p-8 shadow-[0_24px_80px_-30px_rgba(15,23,42,0.22)] backdrop-blur xl:flex">
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-white p-2 shadow-sm">
                <img src={APP_LOGO_URL} alt={APP_NAME} className="h-full w-full object-contain" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex w-fit items-center rounded-full border border-primary/10 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
                  {APP_NAME} • painel do gerente
                </div>
                <div className="text-sm font-medium text-muted-foreground">{APP_NAME}</div>
              </div>
            </div>
            <div className="space-y-4">
              <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-foreground">
                Operação clara, atendimento fluido e decisão rápida em uma só tela.
              </h1>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground">
                Acesse mesas, reservas, fila, canais e suporte com uma interface pensada para o ritmo real do restaurante.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <p className="text-sm font-medium text-foreground">Mesas</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">Acompanhe ocupação e tempo com leitura rápida.</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <p className="text-sm font-medium text-foreground">Fila</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">Entenda quem entra, quem espera e quem já foi alocado.</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
              <p className="text-sm font-medium text-foreground">Canais</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">WhatsApp, Instagram e site em um fluxo único.</p>
            </div>
          </div>
        </section>

        <Card className="w-full border-border/70 bg-card/95 shadow-[0_24px_80px_-30px_rgba(15,23,42,0.22)] backdrop-blur">
          <CardHeader className="space-y-3 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-white p-2 shadow-sm">
                <img src={APP_LOGO_URL} alt={APP_NAME} className="h-full w-full object-contain" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex w-fit items-center rounded-full border border-primary/10 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
                  Acesso do gerente
                </div>
                <CardTitle className="text-2xl tracking-tight">{APP_NAME}</CardTitle>
              </div>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">
              Entre para acompanhar mesas, fila, reservas e atendimento com o seu usuário de operação.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="text-sm font-medium text-foreground">Email ou usuário</div>
              <Input value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <div className="text-sm font-medium text-foreground">Senha</div>
              <Input type="password" value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            <Button
              className="h-11 w-full rounded-xl"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                const r = await login(email, password);
                setLoading(false);
                if (!r.sucesso) return toast.error(r.erro || "Falha no login");
                toast.success("Logado");
                setLocation("/");
              }}
            >
              Entrar
            </Button>
            <div className="rounded-xl border border-dashed border-border/70 bg-muted/40 px-4 py-3 text-xs leading-5 text-muted-foreground">
              Acesso do gerente configurado para esta operação. Use a conta fornecida no preparo do ambiente.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
