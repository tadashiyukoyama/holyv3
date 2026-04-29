import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { useSupportScan, useSupportTools } from "@/hooks/useApi";
import { EmptyState, MetricCard, PageHeader, SectionCard } from "@/components/page-chrome";

const SUPPORT_SESSION_KEY = "aifood_support_session_id";

function getPersistentSessionId() {
  if (typeof window === "undefined") {
    return `sess-${Math.random().toString(36).slice(2, 10)}`;
  }

  const saved = window.localStorage.getItem(SUPPORT_SESSION_KEY);
  if (saved) return saved;

  const next = `sess-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 10)}`;
  window.localStorage.setItem(SUPPORT_SESSION_KEY, next);
  return next;
}

export default function Suporte() {
  const { token, user } = useAuthLocal();
  const toolsQ = useSupportTools();
  const scanM = useSupportScan();
  const [scanResult, setScanResult] = useState<any>(null);
  const [repairInfo, setRepairInfo] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [sessionId] = useState(() => getPersistentSessionId());
  const [msg, setMsg] = useState("");
  const [chat, setChat] = useState<{ role: string; content: string }[]>([]);

  const canReadSupport = ["admin", "manager", "support"].includes(user?.role || "");
  const canExecuteSupport = ["admin", "support"].includes(user?.role || "");

  async function loadHistory() {
    if (!canReadSupport) {
      setHistoryLoading(false);
      return;
    }

    try {
      setHistoryLoading(true);
      const res = await apiFetch<{ sessionId: string; messages: { role: string; content: string }[] }>(
        `/api/support/history?sessionId=${encodeURIComponent(sessionId)}`,
        { token }
      );
      setChat(res.messages.map(message => ({ role: message.role, content: message.content })));
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    void loadHistory();
    // Session id is stable for the life of the page; rehydrate whenever it changes.
  }, [sessionId, canReadSupport]);

  async function runTool(id: string, args?: any) {
    if (id === "fix_inconsistencies" && !canExecuteSupport) {
      toast.error("Esta ação exige suporte:execute");
      return;
    }

    if (id === "fix_inconsistencies") {
      const approved = window.confirm("Essa correção segura exige aprovação humana. Continuar?");
      if (!approved) return;
    }

    const nextArgs = id === "fix_inconsistencies" ? { ...(args || {}), confirm: true } : args;

    try {
      const res = await apiFetch<{ ok: boolean; result: any }>("/api/support/tool", {
        method: "POST",
        token,
        body: { id, args: nextArgs },
      });
      toast.success("Executado");

      if (id === "fix_inconsistencies") {
        setScanResult(res.result?.scan ?? null);
        const repairs = Array.isArray(res.result?.repairs) ? res.result.repairs : [];
        setRepairInfo(
          repairs.length
            ? `Reparo aplicado: ${repairs.length} ajuste(s) sincronizado(s) no estado operacional.`
            : "Reparo executado sem ajustes adicionais."
        );
      } else if (id === "db_scan") {
        setScanResult(res.result);
        setRepairInfo(null);
      } else if (id === "run_checklist") {
        setScanResult(res.result?.scan ?? null);
        setRepairInfo(null);
      }

      return res;
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function runScan() {
    if (!canReadSupport) {
      toast.error("Esta ação exige suporte:read");
      return;
    }

    const res = await scanM.mutateAsync();
    setScanResult(res);
    setRepairInfo(null);
  }

  async function send() {
    const text = msg.trim();
    if (!text || !canExecuteSupport) return;
    setMsg("");
    setChat(prev => [...prev, { role: "user", content: text }]);
    try {
      await apiFetch<{ reply: string; mode?: string }>("/api/support/chat", {
        method: "POST",
        token,
        body: { sessionId, message: text },
      });
      await loadHistory();
    } catch (e: any) {
      setChat(prev => [...prev, { role: "assistant", content: `Erro: ${e.message}` }]);
    }
  }

  const alerts = scanResult?.alerts || [];
  const tools = toolsQ.data?.tools || [];
  const counts = scanResult?.counts || {};
  const toolCount = tools.length;
  const alertCount = alerts.length;
  const historyCount = chat.length;
  const repairCount = Array.isArray(scanResult?.repairs) ? scanResult.repairs.length : repairInfo ? 1 : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Assistente operacional"
        title="Suporte e agente"
        description="Ferramentas operacionais e chat com historico persistido no banco."
        meta={`Sessão ${sessionId.slice(-6)}`}
        actions={
          <>
            <Button variant="outline" className="rounded-xl" onClick={loadHistory} disabled={!canReadSupport}>
              Recarregar histórico
            </Button>
            <Button variant="outline" className="rounded-xl" onClick={runScan} disabled={scanM.isPending || !canReadSupport}>
              Varredura do banco
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Ferramentas" value={toolCount} hint="Ações disponíveis para o time." tone="blue" />
        <MetricCard label="Alertas" value={alertCount} hint="Pendências detectadas no scan." tone="amber" />
        <MetricCard label="Mensagens" value={historyCount} hint="Histórico persistido nesta sessão." tone="emerald" />
        <MetricCard label="Reparos" value={repairCount} hint="Ajustes aplicados pela correção segura." tone="rose" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
        <SectionCard
          title="Ferramentas"
          description="Varredura, checklist e correção segura do estado operacional."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={() => runTool("run_checklist", { kind: "open" })} className="rounded-xl" disabled={!canReadSupport}>
                Checklist abertura
              </Button>
              <Button variant="outline" onClick={() => runTool("run_checklist", { kind: "close" })} className="rounded-xl" disabled={!canReadSupport}>
                Checklist fechamento
              </Button>
              <Button variant="outline" onClick={() => runTool("fix_inconsistencies")} className="rounded-xl" disabled={!canExecuteSupport}>
                Corrigir inconsistências
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="rounded-2xl border border-dashed border-border/70 bg-muted/30 p-4 text-sm text-muted-foreground">
              Tools registradas: {tools.map((t: any) => t.id).join(", ") || "-"}
            </div>

            <div className="grid gap-2">
              {tools.map((tool: any) => (
                <div key={tool.id} className="rounded-2xl border border-border/70 bg-background/80 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-medium text-foreground">{tool.title}</div>
                      <div className="text-xs text-muted-foreground">{tool.description}</div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="rounded-full">
                        {tool.risk}
                      </Badge>
                      <Badge variant="outline" className="rounded-full">
                        {tool.decision === "real_now" ? "real agora" : tool.decision === "approval" ? "aprovacao" : tool.decision}
                      </Badge>
                      <Badge variant="outline" className="rounded-full">
                        {tool.permission}
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {repairInfo ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{repairInfo}</div>
            ) : null}

            {scanResult ? (
              <div className="space-y-4 rounded-2xl border border-border/70 bg-background/80 p-4">
                <div>
                  <div className="text-sm font-semibold text-foreground">Contagens</div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    <div className="rounded-xl border border-border/70 bg-background px-3 py-2">Mesas: {counts.tables ?? "-"}</div>
                    <div className="rounded-xl border border-border/70 bg-background px-3 py-2">Reservas: {counts.reservations ?? "-"}</div>
                    <div className="rounded-xl border border-border/70 bg-background px-3 py-2">Fila: {counts.waitlist ?? "-"}</div>
                    <div className="rounded-xl border border-border/70 bg-background px-3 py-2">Clientes: {counts.customers ?? "-"}</div>
                    <div className="rounded-xl border border-border/70 bg-background px-3 py-2">Canais: {counts.channels ?? "-"}</div>
                    <div className="rounded-xl border border-border/70 bg-background px-3 py-2">Canais ativos: {counts.activeChannels ?? "-"}</div>
                  </div>
                </div>

                <div>
                  <div className="text-sm font-semibold text-foreground">Alertas</div>
                  {alerts.length ? (
                    <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                      {alerts.map((alert: any, index: number) => (
                        <li key={index} className="rounded-xl border border-border/70 bg-background px-3 py-2">
                          {alert.message}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState
                      title="Nenhum alerta"
                      description="A varredura não encontrou inconsistências para esta sessão."
                      className="mt-3"
                    />
                  )}
                </div>
              </div>
            ) : (
              <EmptyState
                title="Rode a varredura para ver contagens e alertas"
                description="O painel de suporte concentra ferramentas de validação, correção segura e observação operacional."
              />
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Chat do agente"
          description="Respostas persistidas por sessão com leitura pronta para o gerente."
          actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{historyCount}</Badge>}
        >
          <div className="space-y-4">
            <div className="h-[360px] space-y-3 overflow-auto rounded-2xl border border-border/70 bg-background/80 p-4">
              {historyLoading ? <div className="text-sm text-muted-foreground">Carregando historico...</div> : null}
              {!historyLoading &&
                chat.map((message, index) => (
                  <div key={index} className={message.role === "user" ? "text-right" : ""}>
                    <div className="inline-block max-w-[92%] rounded-2xl border border-border/70 bg-card px-3 py-2 text-sm shadow-sm">
                      <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{message.role}</div>
                      <div className="mt-1 leading-6 text-foreground">{message.content}</div>
                    </div>
                  </div>
                ))}
              {!historyLoading && !chat.length ? <EmptyState title="Envie uma mensagem" description="O histórico desta sessão aparece aqui depois da primeira interação." /> : null}
            </div>

            <div className="space-y-2">
              <div className="text-sm font-medium text-foreground">Responder cliente</div>
              <Input
                value={msg}
                onChange={e => setMsg(e.target.value)}
                placeholder="Ex: rode uma varredura / explique erro..."
                disabled={!canExecuteSupport}
                onKeyDown={e => {
                  if (e.key === "Enter") send();
                }}
              />
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => setMsg("")} disabled={!msg.trim() || !canExecuteSupport} className="rounded-xl">
                  Limpar
                </Button>
                <Button onClick={send} disabled={!msg.trim() || !canExecuteSupport} className="rounded-xl">
                  Enviar
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-dashed border-border/70 bg-muted/25 px-4 py-3 text-xs leading-5 text-muted-foreground">
              Se <span className="font-mono text-foreground">OPENAI_API_KEY</span> nao estiver configurado ou o provedor falhar, o chat responde em modo offline guiado.
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
