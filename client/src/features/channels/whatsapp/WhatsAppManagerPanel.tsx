import { Badge } from "@/components/ui/badge";
import type { AnyRow } from "./types";

function SideItem({ title, text, meta }: { title: string; text: string; meta?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/75 p-3 transition-transform duration-200 hover:-translate-y-0.5">
      <div className="text-sm font-medium text-slate-950">{title}</div>
      <div className="mt-1 text-sm text-slate-600">{text}</div>
      {meta ? <div className="mt-2 text-[11px] uppercase tracking-[0.18em] text-slate-400">{meta}</div> : null}
    </div>
  );
}

export interface WhatsAppManagerPanelProps {
  tasksCount: number;
  alerts: AnyRow[];
  tasks: AnyRow[];
  documents: AnyRow[];
  contacts: AnyRow[];
}

export function WhatsAppManagerPanel({
  tasksCount,
  alerts,
  tasks,
  documents,
  contacts,
}: WhatsAppManagerPanelProps) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white/85 p-4 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-slate-950">Gerente / Telegram</div>
          <div className="text-xs text-slate-500">Alertas, tarefas, documentos e contatos de apoio.</div>
        </div>
        <Badge variant="secondary" className="rounded-full bg-amber-100 text-amber-900">
          {tasksCount} tarefas
        </Badge>
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">Alertas recentes</div>
          <div className="space-y-2">
            {alerts.slice(0, 3).map(alert => (
              <SideItem key={alert.id} title={alert.title} text={alert.message} meta={`${alert.alertType} • ${alert.severity || "info"}`} />
            ))}
            {!alerts.length ? <div className="text-sm text-slate-500">Sem alertas recentes.</div> : null}
          </div>
        </div>

        <div>
          <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">Tarefas</div>
          <div className="space-y-2">
            {tasks.slice(0, 3).map(task => (
              <SideItem key={task.id} title={task.title} text={task.description || task.priority || "Sem descricao"} meta={`${task.taskType} • ${task.status}`} />
            ))}
            {!tasks.length ? <div className="text-sm text-slate-500">Sem tarefas do gerente.</div> : null}
          </div>
        </div>

        <div>
          <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">Documentos</div>
          <div className="space-y-2">
            {documents.slice(0, 3).map(doc => (
              <SideItem key={doc.id} title={doc.title} text={doc.description || doc.category || "Documento salvo"} meta={doc.status || "active"} />
            ))}
            {!documents.length ? <div className="text-sm text-slate-500">Sem documentos salvos.</div> : null}
          </div>
        </div>

        <div>
          <div className="mb-2 text-xs uppercase tracking-[0.18em] text-slate-400">Contatos de apoio</div>
          <div className="space-y-2">
            {contacts.slice(0, 3).map(contact => (
              <SideItem key={contact.id} title={contact.name} text={contact.company || contact.role || contact.phone || "Contato salvo"} meta={contact.contactType || "supplier"} />
            ))}
            {!contacts.length ? <div className="text-sm text-slate-500">Sem contatos de apoio.</div> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
