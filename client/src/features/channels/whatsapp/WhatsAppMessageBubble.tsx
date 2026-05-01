import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "./helpers";
import type { AnyRow } from "./types";

export function MessageBubble({
  message,
  onRetry,
  retrying,
}: {
  message: AnyRow;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const outbound = message.direction === "outbound";
  const status = `${message.status || (outbound ? "sent" : "received")}`;
  const retryable = outbound && (status === "failed" || status === "queued");
  const providerError = typeof message.payload?.deliveryProviderError === "string" ? message.payload.deliveryProviderError : "";
  const deliveryReason = typeof message.payload?.deliveryReason === "string" ? message.payload.deliveryReason : "";

  return (
    <div className={`flex ${outbound ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[88%] rounded-3xl px-4 py-3 text-sm shadow-sm transition-colors ${
          outbound ? "bg-slate-950 text-white" : "border border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.18em] opacity-70">
          <span>{message.role || (outbound ? "Atendente" : "Cliente")}</span>
          <span>{formatDateTime(message.createdAt)}</span>
        </div>
        <div className="mt-2 whitespace-pre-wrap leading-6">{message.content}</div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] opacity-75">
          <Badge variant="outline" className={outbound ? "border-white/20 bg-white/10 text-white" : "border-slate-200 bg-slate-50 text-slate-600"}>
            {status}
          </Badge>
          {message.payload?.deliveryProvider ? (
            <Badge variant="secondary" className={outbound ? "bg-white/10 text-white" : "bg-slate-100 text-slate-700"}>
              {message.payload.deliveryProvider}
            </Badge>
          ) : null}
          {message.payload?.channelCode ? (
            <Badge variant="secondary" className={outbound ? "bg-white/10 text-white" : "bg-slate-100 text-slate-700"}>
              {message.payload.channelCode}
            </Badge>
          ) : null}
        </div>
        {outbound && (deliveryReason || providerError) ? (
          <div
            className={`mt-3 rounded-2xl px-3 py-2 text-xs leading-5 ${
              outbound ? "bg-white/10 text-white/85" : "bg-amber-50 text-amber-900"
            }`}
          >
            {deliveryReason ? <div>Motivo: {deliveryReason}</div> : null}
            {providerError ? <div>Provedor: {providerError}</div> : null}
          </div>
        ) : null}
        {retryable && onRetry ? (
          <div className="mt-3 flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className={outbound ? "bg-white/10 text-white hover:bg-white/20" : ""}
              onClick={onRetry}
              disabled={retrying}
            >
              <RefreshCw className={`mr-2 h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`} />
              {retrying ? "Reenviando..." : "Reenviar"}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
