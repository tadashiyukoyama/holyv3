import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-lg border-border/70 bg-card/95 shadow-[0_24px_80px_-30px_rgba(15,23,42,0.22)] backdrop-blur">
        <CardHeader className="space-y-3">
          <div className="inline-flex w-fit items-center rounded-full border border-border/70 bg-muted/50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Rota indisponível
          </div>
          <CardTitle className="text-3xl tracking-tight">Página n?o encontrada</CardTitle>
          <p className="text-sm leading-6 text-muted-foreground">
            A rota solicitada n?o existe neste painel. Volte para o início para continuar a opera?o.
          </p>
        </CardHeader>
        <CardContent>
          <Link href="/">
            <Button className="h-11 rounded-xl">Voltar para o dashboard</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
