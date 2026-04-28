import { useState, useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { getLoginUrl } from "@/const";
import SiteSeo from "@/components/SiteSeo";
import {
  Settings, MessageSquare, Calendar, Users, LogOut,
  Save, Eye, EyeOff, CheckCircle, XCircle, Clock,
  Link, Key, Copy, RefreshCw, Info, Bell
} from "lucide-react";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310419663032549993/knLndaBhWGPcBaBxFJ5Ev6/Logo-Holy-Water_0c736651.png";

type Tab = "settings" | "reservations" | "sessions";

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    pending: { label: "Pendente", color: "text-yellow-400 border-yellow-400/40 bg-yellow-400/10" },
    confirmed: { label: "Confirmada", color: "text-green-400 border-green-400/40 bg-green-400/10" },
    cancelled: { label: "Cancelada", color: "text-red-400 border-red-400/40 bg-red-400/10" },
  };
  const s = map[status] || { label: status, color: "text-white/50 border-white/20 bg-white/5" };
  return (
    <span className={`px-2 py-0.5 text-xs border rounded-sm ${s.color}`}>{s.label}</span>
  );
}

function ConversationBadge({ status }: { status?: string | null }) {
  const map: Record<string, { label: string; color: string }> = {
    open: { label: "Aberta", color: "text-sky-300 border-sky-400/30 bg-sky-400/10" },
    needs_human: { label: "Humano", color: "text-red-200 border-red-400/40 bg-red-500/15" },
    resolved: { label: "Resolvida", color: "text-emerald-300 border-emerald-400/30 bg-emerald-400/10" },
  };
  const normalizedStatus = status || "open";
  const current = map[normalizedStatus] || {
    label: normalizedStatus,
    color: "text-white/50 border-white/20 bg-white/5",
  };
  return (
    <span className={`px-2 py-0.5 text-[11px] border rounded-sm flex items-center gap-1 ${current.color}`}>
      {status === "needs_human" && <Bell size={10} />}
      {current.label}
    </span>
  );
}

export default function Admin() {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const [tab, setTab] = useState<Tab>("settings");
  const [showToken, setShowToken] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookToken, setWebhookToken] = useState("");
  const [selectedSession, setSelectedSession] = useState<string | null>(null);

  const settingsQuery = trpc.admin.getSettings.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin",
  });

  const reservationsQuery = trpc.reservations.list.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin" && tab === "reservations",
  });

  const sessionsQuery = trpc.admin.getSessions.useQuery(undefined, {
    enabled: isAuthenticated && user?.role === "admin" && tab === "sessions",
  });

  const sessionMessagesQuery = trpc.admin.getSessionMessages.useQuery(
    { sessionId: selectedSession! },
    { enabled: !!selectedSession && isAuthenticated && user?.role === "admin" }
  );

  const sessions = sessionsQuery.data || [];
  const humanAlertCount = sessions.filter(session => session.status === "needs_human").length;
  const selectedSessionData = sessions.find(session => session.sessionId === selectedSession) || null;

  const setSettingMutation = trpc.admin.setSetting.useMutation({
    onSuccess: () => {
      toast.success("Configura??o salva!");
      settingsQuery.refetch();
    },
    onError: () => toast.error("Erro ao salvar configura??o."),
  });

  const updateStatusMutation = trpc.reservations.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("Status atualizado!");
      reservationsQuery.refetch();
    },
    onError: () => toast.error("Erro ao atualizar status."),
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setWebhookUrl(settingsQuery.data.webhook_url || "");
      setWebhookToken(settingsQuery.data.webhook_token || "");
    }
  }, [settingsQuery.data]);

  const saveWebhookSettings = () => {
    setSettingMutation.mutate({ key: "webhook_url", value: webhookUrl });
    setSettingMutation.mutate({ key: "webhook_token", value: webhookToken });
  };

  const clearWebhook = () => {
    setWebhookUrl("");
    setWebhookToken("");
    setSettingMutation.mutate({ key: "webhook_url", value: "" });
    setSettingMutation.mutate({ key: "webhook_token", value: "" });
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success(`${label} copiado!`));
  };

  // ── Not logged in ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#080d07" }}>
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin mx-auto mb-4"
            style={{ borderColor: "#B08548", borderTopColor: "transparent" }} />
          <p className="text-white/40 text-sm">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "#080d07" }}>
        <div className="text-center max-w-sm w-full">
          <img src={LOGO_URL} alt="Holy Water" className="h-20 w-auto mx-auto mb-8 opacity-70" />
          <h1 className="font-serif text-3xl font-bold text-white mb-2">Área Administrativa</h1>
          <p className="text-white/40 text-sm mb-8">Faça login para acessar o painel de controle</p>
          <a href={getLoginUrl()}
            className="inline-flex btn-gold w-full justify-center py-3.5 text-sm">
            Entrar com Manus
          </a>
          <div className="mt-6">
            <a href="/" className="text-white/25 text-xs hover:text-white/50 transition-colors">
              ← Voltar ao site
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "#080d07" }}>
        <div className="text-center">
          <img src={LOGO_URL} alt="Holy Water" className="h-16 w-auto mx-auto mb-6 opacity-60" />
          <h2 className="font-serif text-2xl font-bold text-white mb-2">Acesso Restrito</h2>
          <p className="text-white/40 text-sm mb-6">Você não tem permissão para acessar esta área.</p>
          <a href="/" className="inline-flex btn-outline-gold text-xs py-2.5 px-6">Voltar ao site</a>
        </div>
      </div>
    );
  }

  // ── Admin Panel ────────────────────────────────────────────────────────────
  const siteUrl = window.location.origin;

  return (
    <div className="min-h-screen" style={{ background: "#080d07" }}>
      <SiteSeo
        title="Holy Water Jundiaí - Área Administrativa"
        description="Painel administrativo do restaurante Holy Water para reservas, conversas, configurações e suporte."
        canonicalPath="/admin"
        noindex
      />
      {/* Sidebar */}
      <div className="flex">
        <aside className="fixed left-0 top-0 bottom-0 w-64 flex flex-col z-30"
          style={{ background: "#060b05", borderRight: "1px solid rgba(176,133,72,0.12)" }}>
          {/* Logo */}
          <div className="p-6 border-b" style={{ borderColor: "rgba(176,133,72,0.12)" }}>
            <img src={LOGO_URL} alt="Holy Water" className="h-12 w-auto" />
            <p className="text-white/30 text-xs mt-2 tracking-widest uppercase">Painel Admin</p>
          </div>

          {/* Nav */}
          <nav className="flex-1 p-4 space-y-1">
            {[
              { id: "settings" as Tab, icon: Settings, label: "Configurações do Agente" },
              { id: "reservations" as Tab, icon: Calendar, label: "Reservas" },
              { id: "sessions" as Tab, icon: MessageSquare, label: "Conversas" },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm transition-all duration-200 text-left"
                style={{
                  background: tab === item.id ? "rgba(176,133,72,0.12)" : "transparent",
                  color: tab === item.id ? "#B08548" : "rgba(240,235,224,0.45)",
                  borderLeft: tab === item.id ? "2px solid #B08548" : "2px solid transparent",
                }}
              >
                <span className="flex flex-1 items-center gap-3 min-w-0">
                  <item.icon size={16} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === "sessions" && humanAlertCount > 0 && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-100">
                    <Bell size={10} />
                    {humanAlertCount}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {/* User */}
          <div className="p-4 border-t" style={{ borderColor: "rgba(176,133,72,0.12)" }}>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
                style={{ background: "#B08548", color: "#080d07" }}>
                {user?.name?.[0]?.toUpperCase() || "A"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-xs font-medium truncate">{user?.name || "Admin"}</p>
                <p className="text-white/30 text-xs">Administrador</p>
              </div>
            </div>
            <div className="flex gap-2">
              <a href="/" className="flex-1 text-center text-xs py-2 transition-colors"
                style={{ border: "1px solid rgba(176,133,72,0.2)", color: "rgba(240,235,224,0.4)" }}
                onMouseEnter={e => (e.currentTarget.style.color = "#B08548")}
                onMouseLeave={e => (e.currentTarget.style.color = "rgba(240,235,224,0.4)")}>
                Ver Site
              </a>
              <button onClick={() => logout()} className="flex-1 flex items-center justify-center gap-1.5 text-xs py-2 transition-colors"
                style={{ border: "1px solid rgba(176,133,72,0.2)", color: "rgba(240,235,224,0.4)" }}
                onMouseEnter={e => (e.currentTarget.style.color = "#ef4444")}
                onMouseLeave={e => (e.currentTarget.style.color = "rgba(240,235,224,0.4)")}>
                <LogOut size={12} /> Sair
              </button>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="ml-64 flex-1 min-h-screen p-8">

          {/* ── SETTINGS TAB ── */}
          {tab === "settings" && (
            <div className="max-w-3xl">
              <div className="mb-8">
                <h1 className="font-serif text-3xl font-bold text-white mb-2">Configurações do Agente</h1>
                  <p className="text-white/40 text-sm">Configure a integração do chatbot com seu serviço mensageiro externo</p>
              </div>

              {/* ── Info Box: Como funciona ── */}
              <div className="p-5 mb-6 rounded-sm" style={{ background: "rgba(176,133,72,0.08)", border: "1px solid rgba(176,133,72,0.2)" }}>
                <div className="flex gap-3">
                  <Info size={18} className="shrink-0 mt-0.5" style={{ color: "#B08548" }} />
                  <div>
                    <p className="text-white text-sm font-semibold mb-2">Como funciona a integração</p>
                    <p className="text-white/50 text-sm leading-relaxed mb-3">
                      Quando um cliente envia uma mensagem no chat do site, o agente encaminha para o seu serviço mensageiro via webhook. Seu serviço processa a mensagem, cria a memória da sessão e retorna a resposta. Se o webhook não estiver configurado, o agente usa IA interna como fallback.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                      {[
                        { step: "1", label: "Cliente envia mensagem no site" },
                        { step: "2", label: "Webhook envia para seu mensageiro com sessionId" },
                        { step: "3", label: "Seu app responde com o texto de retorno" },
                      ].map(s => (
                        <div key={s.step} className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5"
                            style={{ background: "#B08548", color: "#080d07" }}>{s.step}</span>
                          <p className="text-white/50 text-xs leading-relaxed">{s.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Endpoint Info (para configurar no app mensageiro) ── */}
              <div className="p-6 mb-6" style={{ background: "#0d1a0b", border: "1px solid rgba(176,133,72,0.15)" }}>
                <h2 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                  <Key size={15} style={{ color: "#B08548" }} />
                  Dados para configurar no seu App Mensageiro
                </h2>
                <p className="text-white/40 text-xs mb-4">
                  Configure estes dados no seu serviço mensageiro para que ele saiba de onde vêm as mensagens e como identificar cada cliente:
                </p>

                <div className="space-y-3">
                  {/* Site URL */}
                  <div>
                    <label className="section-label block mb-1.5">URL do Site (origem das mensagens)</label>
                    <div className="flex gap-2">
                      <div className="flex-1 px-3 py-2.5 text-sm font-mono"
                        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(176,133,72,0.15)", color: "#B08548" }}>
                        {siteUrl}
                      </div>
                      <button onClick={() => copyToClipboard(siteUrl, "URL do site")}
                        className="px-3 transition-colors" style={{ border: "1px solid rgba(176,133,72,0.2)", color: "rgba(240,235,224,0.4)" }}
                        onMouseEnter={e => (e.currentTarget.style.color = "#B08548")}
                        onMouseLeave={e => (e.currentTarget.style.color = "rgba(240,235,224,0.4)")}>
                        <Copy size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Webhook endpoint */}
                  <div>
                    <label className="section-label block mb-1.5">Endpoint que recebe as mensagens (POST)</label>
                    <div className="flex gap-2">
                      <div className="flex-1 px-3 py-2.5 text-sm font-mono"
                        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(176,133,72,0.15)", color: "#B08548" }}>
                        {siteUrl}/api/trpc/chat.sendMessage
                      </div>
                      <button onClick={() => copyToClipboard(`${siteUrl}/api/trpc/chat.sendMessage`, "Endpoint")}
                        className="px-3 transition-colors" style={{ border: "1px solid rgba(176,133,72,0.2)", color: "rgba(240,235,224,0.4)" }}
                        onMouseEnter={e => (e.currentTarget.style.color = "#B08548")}
                        onMouseLeave={e => (e.currentTarget.style.color = "rgba(240,235,224,0.4)")}>
                        <Copy size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Payload format */}
                  <div>
                    <label className="section-label block mb-1.5">Formato do payload enviado ao seu webhook (JSON)</label>
                    <div className="px-4 py-3 text-xs font-mono leading-relaxed"
                      style={{ background: "rgba(0,0,0,0.3)", border: "1px solid rgba(176,133,72,0.1)", color: "#c9a55a" }}>
                      {`{
  "sessionId": "hw_abc123xyz",   // ID único da sessão do cliente
  "message": "Quero reservar uma mesa",
  "history": [                   // Histórico da conversa
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ],
  "timestamp": "2025-03-01T12:00:00Z"
}`}
                    </div>
                    <p className="text-white/30 text-xs mt-2">
                      O <strong className="text-white/50">sessionId</strong> identifica cada cliente — use-o para manter a memória da conversa no seu mensageiro.
                    </p>
                  </div>

                  {/* Expected response */}
                  <div>
                    <label className="section-label block mb-1.5">Resposta esperada do seu webhook (JSON)</label>
                    <div className="px-4 py-3 text-xs font-mono leading-relaxed"
                      style={{ background: "rgba(0,0,0,0.3)", border: "1px solid rgba(176,133,72,0.1)", color: "#c9a55a" }}>
                      {`{
  "response": "Olá! Posso te ajudar a reservar uma mesa..."
  // OU também aceita: "message" ou "text"
}`}
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Webhook Configuration ── */}
              <div className="p-6 mb-6" style={{ background: "#0d1a0b", border: "1px solid rgba(176,133,72,0.15)" }}>
                <h2 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                  <Link size={15} style={{ color: "#B08548" }} />
                  Configurar Webhook (URL do seu Mensageiro)
                </h2>
                  <p className="text-white/40 text-xs mb-5">
                    Insira a URL do seu serviço mensageiro. Quando configurado, todas as mensagens serão encaminhadas para este endpoint.
                  </p>

                <div className="space-y-4">
                  <div>
                    <label className="section-label block mb-2">URL do Webhook *</label>
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={e => setWebhookUrl(e.target.value)}
                      placeholder="https://seu-mensageiro.com/webhook"
                      className="w-full px-4 py-3 text-sm text-white placeholder-white/25 focus:outline-none transition-colors"
                      style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(176,133,72,0.2)" }}
                      onFocus={e => (e.target.style.borderColor = "#B08548")}
                      onBlur={e => (e.target.style.borderColor = "rgba(176,133,72,0.2)")}
                    />
                  </div>

                  <div>
                    <label className="section-label block mb-2">Token de Autenticação (opcional)</label>
                    <div className="flex gap-2">
                      <input
                        type={showToken ? "text" : "password"}
                        value={webhookToken}
                        onChange={e => setWebhookToken(e.target.value)}
                        placeholder="Bearer token para autenticar o webhook"
                        className="flex-1 px-4 py-3 text-sm text-white placeholder-white/25 focus:outline-none transition-colors"
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(176,133,72,0.2)" }}
                        onFocus={e => (e.target.style.borderColor = "#B08548")}
                        onBlur={e => (e.target.style.borderColor = "rgba(176,133,72,0.2)")}
                      />
                      <button onClick={() => setShowToken(v => !v)}
                        className="px-4 transition-colors" style={{ border: "1px solid rgba(176,133,72,0.2)", color: "rgba(240,235,224,0.4)" }}
                        onMouseEnter={e => (e.currentTarget.style.color = "#B08548")}
                        onMouseLeave={e => (e.currentTarget.style.color = "rgba(240,235,224,0.4)")}>
                        {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    <p className="text-white/25 text-xs mt-1.5">
                      Enviado como <code className="text-white/40">Authorization: Bearer &lt;token&gt;</code> no header
                    </p>
                  </div>

                  {/* Status atual */}
                  {settingsQuery.data && (
                    <div className="flex items-center gap-2 py-2">
                      {settingsQuery.data.webhook_url ? (
                        <>
                          <CheckCircle size={14} className="text-green-400" />
                          <span className="text-green-400 text-xs">Webhook configurado e ativo</span>
                        </>
                      ) : (
                        <>
                          <XCircle size={14} className="text-yellow-400" />
                          <span className="text-yellow-400 text-xs">Sem webhook — usando IA interna como fallback</span>
                        </>
                      )}
                    </div>
                  )}

                  <div className="flex gap-3 pt-2">
                    <button onClick={saveWebhookSettings} disabled={setSettingMutation.isPending}
                      className="inline-flex btn-gold py-2.5 px-6 text-xs flex items-center gap-2">
                      <Save size={14} />
                      {setSettingMutation.isPending ? "Salvando..." : "Salvar Configurações"}
                    </button>
                    {webhookUrl && (
                      <button onClick={clearWebhook}
                        className="inline-flex btn-outline-gold py-2.5 px-6 text-xs flex items-center gap-2">
                        <XCircle size={14} />
                        Remover Webhook
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── RESERVATIONS TAB ── */}
          {tab === "reservations" && (
            <div>
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h1 className="font-serif text-3xl font-bold text-white mb-1">Reservas</h1>
                  <p className="text-white/40 text-sm">Gerencie as reservas de mesas</p>
                </div>
                <button onClick={() => reservationsQuery.refetch()}
                  className="flex items-center gap-2 text-xs py-2 px-4 transition-colors"
                  style={{ border: "1px solid rgba(176,133,72,0.2)", color: "rgba(240,235,224,0.4)" }}
                  onMouseEnter={e => (e.currentTarget.style.color = "#B08548")}
                  onMouseLeave={e => (e.currentTarget.style.color = "rgba(240,235,224,0.4)")}>
                  <RefreshCw size={13} /> Atualizar
                </button>
              </div>

              {reservationsQuery.isLoading ? (
                <div className="text-center py-16 text-white/30">Carregando reservas...</div>
              ) : !reservationsQuery.data?.length ? (
                <div className="text-center py-16" style={{ border: "1px solid rgba(176,133,72,0.1)" }}>
                  <Calendar size={32} className="mx-auto mb-3 opacity-20" style={{ color: "#B08548" }} />
                  <p className="text-white/30 text-sm">Nenhuma reserva encontrada</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {reservationsQuery.data.map(r => (
                    <div key={r.id} className="p-5 flex flex-wrap items-center gap-4"
                      style={{ background: "#0d1a0b", border: "1px solid rgba(176,133,72,0.1)" }}>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1">
                          <p className="text-white font-semibold text-sm">{r.clientName}</p>
                          <StatusBadge status={r.status} />
                        </div>
                        <div className="flex flex-wrap gap-4 text-xs" style={{ color: "rgba(240,235,224,0.4)" }}>
                          <span>📱 {r.clientPhone}</span>
                          <span>📅 {r.date} às {r.time}</span>
                          <span>👥 {r.partySize} pessoa{r.partySize > 1 ? "s" : ""}</span>
                          {r.observations && <span>📝 {r.observations}</span>}
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        {r.status !== "confirmed" && (
                          <button onClick={() => updateStatusMutation.mutate({ id: r.id, status: "confirmed" })}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs transition-colors"
                            style={{ background: "rgba(74,222,128,0.1)", border: "1px solid rgba(74,222,128,0.3)", color: "#4ade80" }}>
                            <CheckCircle size={12} /> Confirmar
                          </button>
                        )}
                        {r.status !== "cancelled" && (
                          <button onClick={() => updateStatusMutation.mutate({ id: r.id, status: "cancelled" })}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs transition-colors"
                            style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444" }}>
                            <XCircle size={12} /> Cancelar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── SESSIONS TAB ── */}
          {tab === "sessions" && (
            <div>
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div>
                  <h1 className="font-serif text-3xl font-bold text-white mb-1">Conversas</h1>
                  <p className="text-white/40 text-sm">Sessões de chat dos clientes</p>
                </div>
                  {humanAlertCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-500/15 px-3 py-1 text-xs font-semibold text-red-100">
                      <Bell size={12} />
                      {humanAlertCount} alerta{humanAlertCount > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <button onClick={() => sessionsQuery.refetch()}
                  className="flex items-center gap-2 text-xs py-2 px-4 transition-colors"
                  style={{ border: "1px solid rgba(176,133,72,0.2)", color: "rgba(240,235,224,0.4)" }}
                  onMouseEnter={e => (e.currentTarget.style.color = "#B08548")}
                  onMouseLeave={e => (e.currentTarget.style.color = "rgba(240,235,224,0.4)")}>
                  <RefreshCw size={13} /> Atualizar
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {/* Sessions list */}
                <div className="space-y-2">
                  {sessionsQuery.isLoading ? (
                    <div className="text-center py-8 text-white/30 text-sm">Carregando...</div>
                  ) : !sessionsQuery.data?.length ? (
                    <div className="text-center py-12" style={{ border: "1px solid rgba(176,133,72,0.1)" }}>
                      <MessageSquare size={28} className="mx-auto mb-2 opacity-20" style={{ color: "#B08548" }} />
                      <p className="text-white/30 text-sm">Nenhuma conversa ainda</p>
                    </div>
                  ) : (
                    sessionsQuery.data.map(s => (
                      <button key={s.id} onClick={() => setSelectedSession(s.sessionId)}
                        className="w-full p-4 text-left transition-all duration-200"
                        style={{
                          background:
                            s.status === "needs_human"
                              ? "rgba(127,29,29,0.24)"
                              : selectedSession === s.sessionId
                                ? "rgba(176,133,72,0.12)"
                                : "#0d1a0b",
                          border: `1px solid ${
                            s.status === "needs_human"
                              ? "rgba(248,113,113,0.45)"
                              : selectedSession === s.sessionId
                                ? "rgba(176,133,72,0.4)"
                                : "rgba(176,133,72,0.1)"
                          }`,
                        }}>
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className="text-white text-sm font-medium truncate">
                            {s.clientName || "Cliente Anônimo"}
                          </p>
                          <span className="text-white/25 text-xs shrink-0">
                            {new Date(s.createdAt).toLocaleDateString("pt-BR")}
                          </span>
                        </div>
                        <p className="text-white/35 text-xs font-mono truncate">{s.sessionId}</p>
                        <div className="mt-2 flex items-center gap-2">
                          <ConversationBadge status={s.status} />
                          {s.lastAlertType === "human_handoff" && (
                            <span className="rounded-full border border-red-400/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-medium text-red-100">
                              destaque na central
                            </span>
                          )}
                        </div>
                        {s.clientPhone && (
                          <p className="text-white/35 text-xs mt-1">📱 {s.clientPhone}</p>
                        )}
                      </button>
                    ))
                  )}
                </div>

                {/* Messages */}
                <div style={{ background: "#0d1a0b", border: "1px solid rgba(176,133,72,0.1)" }}>
                  {!selectedSession ? (
                    <div className="flex items-center justify-center h-64">
                      <p className="text-white/25 text-sm">Selecione uma sessão para ver as mensagens</p>
                    </div>
                  ) : sessionMessagesQuery.isLoading ? (
                    <div className="flex items-center justify-center h-64">
                      <p className="text-white/30 text-sm">Carregando mensagens...</p>
                    </div>
                  ) : (
                    <div className="p-4">
                      {selectedSessionData?.status === "needs_human" && (
                        <div className="mb-4 rounded-sm border border-red-400/30 bg-red-500/10 px-4 py-3 text-red-100">
                          <div className="flex items-start gap-3">
                            <Bell size={16} className="mt-0.5 shrink-0" />
                            <div>
                              <p className="text-sm font-semibold">Atendimento humano solicitado</p>
                              <p className="text-xs text-red-100/80">
                                A conversa está destacada para a equipe. O gerente recebeu o aviso e pode assumir o atendimento manualmente.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                      <div className="h-96 overflow-y-auto space-y-3 scrollbar-hide">
                        {sessionMessagesQuery.data?.map((msg, i) => (
                          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                            <div className="max-w-[85%] px-3 py-2 text-xs leading-relaxed"
                              style={{
                                background: msg.role === "user" ? "rgba(176,133,72,0.2)" : "rgba(255,255,255,0.05)",
                                color: msg.role === "user" ? "#e8d5a3" : "rgba(240,235,224,0.7)",
                                borderRadius: msg.role === "user" ? "8px 8px 2px 8px" : "8px 8px 8px 2px",
                              }}>
                              {msg.content}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
