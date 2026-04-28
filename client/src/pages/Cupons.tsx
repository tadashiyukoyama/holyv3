import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthLocal } from "@/contexts/AuthLocalContext";
import { apiFetch } from "@/lib/api";
import { EmptyState, MetricCard, PageHeader, SectionCard } from "@/components/page-chrome";

type CouponType = "percentage" | "birthday_free_bill";

type CouponFormState = {
  code: string;
  description: string;
  couponType: CouponType;
  discountPercent: number;
  minimumPartySize: number;
};

function buildCouponForm(coupon?: any): CouponFormState {
  const couponType = (coupon?.couponType as CouponType) || (coupon?.appliesToBirthday ? "birthday_free_bill" : "percentage");
  return {
    code: coupon?.code || "",
    description: coupon?.description || "",
    couponType,
    discountPercent: couponType === "birthday_free_bill" ? 100 : Number(coupon?.discountPercent ?? 10),
    minimumPartySize: Number(coupon?.minimumPartySize ?? (couponType === "birthday_free_bill" ? 15 : 0)),
  };
}

function couponLabel(coupon: any) {
  if (coupon?.couponType === "birthday_free_bill" || coupon?.appliesToBirthday) {
    return `Aniversariante gratis a partir de ${Number(coupon?.minimumPartySize || 15)} pessoas`;
  }
  const percent = Number(coupon?.discountPercent || 0);
  return percent > 0 ? `${percent}% de desconto` : "Cupom ativo";
}

export default function Cupons() {
  const { token } = useAuthLocal();
  const couponsQ = useQuery({
    queryKey: ["coupons"],
    queryFn: () => apiFetch<{ coupons: any[] }>("/api/coupons", { token }),
  });

  const [open, setOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<"create" | "edit">("create");
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [form, setForm] = useState<CouponFormState>(() => buildCouponForm());

  function openCreateDialog() {
    setDialogMode("create");
    setEditingCouponId(null);
    setForm(buildCouponForm());
    setOpen(true);
  }

  function openEditDialog(coupon: any) {
    setDialogMode("edit");
    setEditingCouponId(coupon.id);
    setForm(buildCouponForm(coupon));
    setOpen(true);
  }

  function closeDialog() {
    setOpen(false);
    setDialogMode("create");
    setEditingCouponId(null);
    setForm(buildCouponForm());
  }

  async function saveCoupon() {
    const payload = {
      code: form.code.trim(),
      description: form.description.trim() || null,
      couponType: form.couponType,
      discountPercent: form.couponType === "birthday_free_bill" ? 100 : Number(form.discountPercent || 0),
      minimumPartySize: form.couponType === "birthday_free_bill" ? Math.max(15, Number(form.minimumPartySize || 15)) : Number(form.minimumPartySize || 0),
      appliesToBirthday: form.couponType === "birthday_free_bill",
      active: true,
    };

    try {
      if (dialogMode === "edit" && editingCouponId) {
        await apiFetch(`/api/coupons/${editingCouponId}`, { method: "PUT", token, body: payload });
        toast.success("Cupom atualizado");
      } else {
        await apiFetch("/api/coupons", { method: "POST", token, body: payload });
        toast.success("Cupom criado");
      }
      closeDialog();
      couponsQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  async function toggle(c: any) {
    try {
      await apiFetch(`/api/coupons/${c.id}`, { method: "PUT", token, body: { active: !c.active } });
      couponsQ.refetch();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  const coupons = couponsQ.data?.coupons || [];
  const activeCoupons = coupons.filter((coupon: any) => coupon.active).length;
  const birthdayCoupons = coupons.filter((coupon: any) => coupon?.couponType === "birthday_free_bill" || coupon?.appliesToBirthday).length;
  const percentageCoupons = coupons.filter((coupon: any) => (coupon?.couponType || "percentage") === "percentage").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Promocoes e regras"
        title="Cupons"
        description="Promocoes e descontos reais para o restaurante."
        meta={`${coupons.length} cadastrados`}
        actions={
          <>
            <Button variant="outline" className="rounded-xl" onClick={() => couponsQ.refetch()}>
              Atualizar
            </Button>
            <Button className="rounded-xl" onClick={openCreateDialog}>
              Novo cupom
            </Button>
          </>
        }
      />

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Cupons" value={coupons.length} hint="Lista cadastrada no sistema." tone="blue" />
        <MetricCard label="Ativos" value={activeCoupons} hint="Disponiveis para uso operacional." tone="emerald" />
        <MetricCard label="Percentual" value={percentageCoupons} hint="Promocoes com desconto percentual." tone="amber" />
        <MetricCard label="Aniversario" value={birthdayCoupons} hint="Regras especiais de aniversariante." tone="rose" />
      </div>

      <SectionCard
        title="Lista"
        description="Cadastro, manutencao e ativacao de campanhas."
        actions={<Badge className="rounded-full border border-border/70 bg-slate-100 text-slate-700">{coupons.length} visiveis</Badge>}
      >
        <div className="space-y-3">
          {couponsQ.isLoading ? <div className="text-sm text-muted-foreground">Carregando...</div> : null}

          {!couponsQ.isLoading && coupons.length ? (
            <div className="space-y-2">
              {coupons.map((c: any) => (
                <div
                  key={c.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/80 p-4 shadow-sm transition-colors hover:bg-background md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="font-medium text-foreground">{c.code}</div>
                      <div className={`rounded-full border px-2 py-1 text-[11px] ${c.active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-100 text-slate-600"}`}>
                        {c.active ? "Ativo" : "Inativo"}
                      </div>
                    </div>
                    {c.description ? <div className="text-xs leading-5 text-muted-foreground truncate">{c.description}</div> : null}
                    <div className="text-xs leading-5 text-muted-foreground">{couponLabel(c)}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" onClick={() => openEditDialog(c)}>
                      Editar
                    </Button>
                    <Button variant="outline" onClick={() => toggle(c)}>
                      {c.active ? "Desativar" : "Ativar"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {!couponsQ.isLoading && !coupons.length ? (
            <EmptyState
              title="Nenhum cupom cadastrado ainda"
              description="Crie a primeira promocao para disponibilizar descontos e regras especiais."
              action={<Button onClick={openCreateDialog}>Novo cupom</Button>}
            />
          ) : null}
        </div>
      </SectionCard>

      <Dialog open={open} onOpenChange={nextOpen => (nextOpen ? setOpen(true) : closeDialog())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogMode === "edit" ? "Editar cupom" : "Novo cupom"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-2">
              <Label>Codigo</Label>
              <Input value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} placeholder="WELCOME10" />
            </div>
            <div className="grid gap-2">
              <Label>Descricao</Label>
              <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="10% de desconto" />
            </div>
            <div className="grid gap-2">
              <Label>Tipo</Label>
              <Select value={form.couponType} onValueChange={value => setForm(f => ({ ...f, couponType: value as CouponType, discountPercent: value === "birthday_free_bill" ? 100 : f.discountPercent, minimumPartySize: value === "birthday_free_bill" ? Math.max(f.minimumPartySize || 15, 15) : f.minimumPartySize }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentual</SelectItem>
                  <SelectItem value="birthday_free_bill">Aniversariante gratis</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Percentual</Label>
              <Input
                type="number"
                min="1"
                max="100"
                value={form.couponType === "birthday_free_bill" ? 100 : form.discountPercent}
                onChange={e => setForm(f => ({ ...f, discountPercent: Number(e.target.value) }))}
                disabled={form.couponType === "birthday_free_bill"}
              />
              {form.couponType === "birthday_free_bill" ? (
                <div className="text-xs text-muted-foreground">Conta do aniversariante fica gratis.</div>
              ) : null}
            </div>
            <div className="grid gap-2">
              <Label>Minimo de pessoas</Label>
              <Input
                type="number"
                min="0"
                value={form.couponType === "birthday_free_bill" ? form.minimumPartySize || 15 : form.minimumPartySize}
                onChange={e => setForm(f => ({ ...f, minimumPartySize: Number(e.target.value) }))}
              />
              {form.couponType === "birthday_free_bill" ? (
                <div className="text-xs text-muted-foreground">A regra vale para reservas com 15 pessoas ou mais.</div>
              ) : (
                <div className="text-xs text-muted-foreground">Deixe em 0 se o cupom nao precisar de minimo de pessoas.</div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>
              Cancelar
            </Button>
            <Button onClick={saveCoupon} disabled={!form.code.trim()}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
