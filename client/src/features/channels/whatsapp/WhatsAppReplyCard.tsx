import { Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { KeyboardEvent } from "react";

export interface WhatsAppReplyCardProps {
  channelLabel: string;
  selectedConversationId: string | null;
  reply: string;
  sending: boolean;
  onReplyChange: (value: string) => void;
  onClearReply: () => void;
  onSendReply: () => void;
  onReplyKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
}

export function WhatsAppReplyCard({
  channelLabel,
  selectedConversationId,
  reply,
  sending,
  onReplyChange,
  onClearReply,
  onSendReply,
  onReplyKeyDown,
}: WhatsAppReplyCardProps) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-950">Responder cliente</div>
          <div className="text-xs text-slate-500">A mensagem vai para o historico e atualiza a conversa selecionada.</div>
        </div>
        <Badge variant="outline" className="rounded-full border-amber-200 bg-amber-50 text-amber-900">
          {channelLabel}
        </Badge>
      </div>

      <div className="mt-4 space-y-3">
        <Label>Mensagem</Label>
        <Textarea
          value={reply}
          onChange={e => onReplyChange(e.target.value)}
          onKeyDown={onReplyKeyDown}
          placeholder="Escreva uma resposta natural, curta e humana..."
          className="min-h-[130px] resize-none rounded-2xl border-slate-200 bg-white"
        />
        <div className="text-xs text-slate-500">
          `Ctrl+Enter` envia sem tirar a mao do teclado.
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClearReply} disabled={!reply.trim()} className="rounded-full">
            Limpar
          </Button>
          <Button onClick={onSendReply} disabled={!selectedConversationId || !reply.trim() || sending} className="rounded-full bg-slate-950 text-white hover:bg-slate-800">
            <Send className="mr-2 h-4 w-4" />
            {sending ? "Enviando..." : "Enviar resposta"}
          </Button>
        </div>
      </div>
    </div>
  );
}
