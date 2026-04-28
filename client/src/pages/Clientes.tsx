import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { useCustomers } from "@/hooks/useApi";
import { EmptyState, MetricCard, PageHeader, SectionCard } from "@/components/page-chrome";

type CustomerFormState = {
  name: string;
  company: string;
  phone: string;
  notes: string;
};

function buildCustomerForm(customer?: any): CustomerFormState {
  return {
    name: customer?.name || "",
    company: customer?.company || "",
    phone: customer?.phone || "",
    notes: customer?.notes || "",
  };
}

function customerSummary(customer: any) {
  const parts = [customer?.company, customer?.phone, customer?.historySummary, customer?.notes].filter(Boolean);
  return parts.length ? parts.join(" • ") : "Sem telefone ou observação";
}

export default function Clientes() {
  const { token } = useAuthLocal();
  const [q, setQ] = useState("");
  const customersQ = useCustomers(q);

  const [open, setOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [form, setForm] = useState<CustomerFormState>(() => buildCustomerForm());
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  function openCreateDialog() {
    setDialogMode("create");
    setEditingCustomerId(null);
    setForm(buildCustomerForm());
    setOpen(true);
  }

  function openEditDialog(customer: any) {
    setDialogMode("edit");
    setEditingCustomerId(customer.id);
    setForm(buildCustomerForm(customer));
    setOpen(true);
  }

  function closeDialog() {
    setOpen(false);
    setDialogMode("create");
    setEditingCustomerId(null);
    setForm(buildCustomerForm());
  }

  async function saveCustomer() {
    const payload = {
      name: form.name.trim(),
      company: form.company.trim() || null,
      phone: form.phone.trim() || null,
      notes: form.notes.trim() || null,
    };

    try {
      if (dialogMode === "edit" && editingCustomerId) {
        await apiFetch(`/api/customers/${editingCustomerId}`, { method: "PUT", token, body: payload });
        toast.success("Cliente atualizado");
      } else {
        await apiFetch("/api/customers", { method: "POST", token, body: payload });
        toast.success("Cliente criado");
      }
      closeDialog();
      customersQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function deleteCustomer() {
    if (!deleteTarget) return;

    try {
      await apiFetch(`/api/customers/${deleteTarget.id}`, { method: "DELETE", token });
      toast.success("Cliente excluido");
      setDeleteTarget(null);
      customersQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  const customers = customersQ.data?.customers || [];
  const hasQuery = q.trim().length > 0;
  const withPhone = useMemo(() => customers.filter((customer: any) => !!customer.phone).length, [customers]);
  const withNotes = useMemo(
    () => customers.filter((customer: any) => !!customer.notes || !!customer.historySummary || !!customer.company).length,
    [customers]
  );
  const totalCount = customersQ.data?.customers?.length ?? 0;

  function exportCustomers() {
    if (!customers.length) return;

    const stamp = new Date().toISOString().slice(0, 10);
    const suffix = hasQuery ? `-filtro-${q.trim().slice(0, 24).replace(/[^a-zA-Z0-9-_]+/g, "_")}` : "-base-completa";

    const rows = customers.map((customer: any) => ({
      Nome: customer.name ?? "",
      Empresa: customer.company ?? "",
      Telefone: customer.phone ?? "",
      Historico: customer.historySummary ?? "",
      Observacao: customer.notes ?? "",
      "Criado em": customer.createdAt ? new Date(customer.createdAt).toLocaleString("pt-BR") : "",
      "Atualizado em": customer.updatedAt ? new Date(customer.updatedAt).toLocaleString("pt-BR") : "",
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows, {
      header: ["Nome", "Empresa", "Telefone", "Historico", "Observacao", "Criado em", "Atualizado em"],
    });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Clientes");
    XLSX.writeFile(workbook, `clientes${suffix}-${stamp}.xlsx`);
    toast.success("Planilha exportada");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cadastro unificado"
        title="Clientes"
        description="Busca por nome, empresa, telefone e historico com manutencao completa."
        meta={hasQuery ? "Filtro ativo" : "Base completa"}
        actions={
          <>
            <Button variant="outline" className="rounded-xl" onClick={() => customersQ.refetch()}>
              Atualizar
            </Button>
            <Button className="rounded-xl" onClick={openCreateDialog}>
              Novo cliente
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Clientes" value={totalCount} hint="Base atualmente carregada." tone="blue" />
        <MetricCard label="Com telefone" value={withPhone} hint="Facilita contato e integracao." tone="emerald" />
        <MetricCard label="Com observação" value={withNotes} hint="Contexto operacional salvo." tone="amber" />
        <MetricCard label="Resultados" value={customers.length} hint={hasQuery ? "Filtro pesquisado agora." : "Lista sem filtro."} tone="rose" />
      </div>

      <SectionCard
        title="Lista"
        description="Pesquisa e manutencao completa dos clientes."
        actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{customers.length} visiveis</Badge>}
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <div className="flex-1 space-y-2">
              <Label>Buscar</Label>
              <Input value={q} onChange={e => setQ(e.target.value)} placeholder="nome, empresa, telefone, historico" />
            </div>
            <Button variant="outline" onClick={() => customersQ.refetch()}>
              Filtrar
            </Button>
            <Button variant="outline" onClick={exportCustomers} disabled={!customers.length}>
              Exportar planilha
            </Button>
          </div>

          {customersQ.isLoading ? <div className="text-sm text-muted-foreground">Carregando...</div> : null}

          {!customersQ.isLoading && customers.length ? (
            <div className="space-y-3">
              {customers.map((c: any) => (
                <div
                  key={c.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm transition-colors hover:bg-background md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="font-medium text-foreground">{c.name}</div>
                    <div className="text-xs leading-5 text-muted-foreground truncate">{customerSummary(c)}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => openEditDialog(c)}>
                      Editar
                    </Button>
                    <Button variant="outline" onClick={() => setDeleteTarget(c)}>
                      Excluir
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {!customersQ.isLoading && !customers.length ? (
            <EmptyState
              title={hasQuery ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado ainda"}
              description={
                hasQuery
                  ? "Ajuste a busca ou limpe o filtro para voltar a ver a base completa."
                  : "O cadastro aparece aqui quando houver clientes importados ou criados pelo painel."
              }
              action={hasQuery ? <Button variant="outline" onClick={() => setQ("")}>Limpar busca</Button> : <Button onClick={openCreateDialog}>Novo cliente</Button>}
            />
          ) : null}
        </div>
      </SectionCard>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir {deleteTarget?.name || "este cliente"}? Esta acao nao pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteTarget(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={deleteCustomer}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={open} onOpenChange={nextOpen => (nextOpen ? setOpen(true) : closeDialog())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogMode === "edit" ? "Editar cliente" : "Novo cliente"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <div>
              <Label>Nome</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <Label>Empresa</Label>
              <Input value={form.company} onChange={e => setForm(f => ({ ...f, company: e.target.value }))} />
            </div>
            <div>
              <Label>Telefone</Label>
              <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
            <div>
              <Label>Observacao</Label>
              <Input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>
              Cancelar
            </Button>
            <Button onClick={saveCustomer} disabled={!form.name.trim()}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
