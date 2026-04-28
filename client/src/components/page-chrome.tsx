import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({ eyebrow, title, description, meta, actions, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between", className)}>
      <div className="min-w-0 space-y-3">
        {eyebrow ? (
          <Badge variant="secondary" className="w-fit rounded-full border border-primary/10 bg-primary/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
            {eyebrow}
          </Badge>
        ) : null}
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
          {description ? <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p> : null}
        </div>
        {meta ? <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">{meta}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

type MetricCardProps = {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "blue" | "emerald" | "amber" | "rose" | "slate";
  compact?: boolean;
  className?: string;
};

const toneMap = {
  blue: "from-sky-500/18 via-sky-500/8 to-transparent",
  emerald: "from-emerald-500/18 via-emerald-500/8 to-transparent",
  amber: "from-amber-500/18 via-amber-500/8 to-transparent",
  rose: "from-rose-500/18 via-rose-500/8 to-transparent",
  slate: "from-slate-500/14 via-slate-500/6 to-transparent",
} as const;

export function MetricCard({ label, value, hint, tone = "slate", compact = false, className }: MetricCardProps) {
  return (
    <Card className={cn("relative overflow-hidden border-border/70 bg-card/95 shadow-[0_12px_35px_-24px_rgba(15,23,42,0.22)]", className)}>
      <div className={cn("absolute inset-x-0 top-0 h-1 bg-gradient-to-r", toneMap[tone])} />
      <CardHeader className={cn("space-y-2 pb-2", compact && "space-y-1 pb-1 pt-3")}>
        <CardTitle className={cn("font-medium text-muted-foreground", compact ? "text-[11px] uppercase tracking-[0.18em]" : "text-sm")}>{label}</CardTitle>
      </CardHeader>
      <CardContent className={cn("space-y-2", compact && "space-y-1 pb-3 pt-0")}>
        <div className={cn("font-semibold tracking-tight text-foreground", compact ? "text-xl" : "text-3xl")}>{value}</div>
        {hint ? <p className={cn("leading-5 text-muted-foreground", compact ? "text-[11px]" : "text-xs")}>{hint}</p> : null}
      </CardContent>
    </Card>
  );
}

type SectionCardProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function SectionCard({ title, description, actions, children, className }: SectionCardProps) {
  return (
    <Card className={cn("border-border/70 bg-card/95 shadow-[0_18px_50px_-30px_rgba(15,23,42,0.18)]", className)}>
      <CardHeader className="gap-4 pb-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base tracking-tight text-foreground">{title}</CardTitle>
            {description ? <CardDescription className="max-w-3xl text-sm leading-6">{description}</CardDescription> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("rounded-2xl border border-dashed border-border/80 bg-muted/25 px-5 py-6 text-sm text-muted-foreground", className)}>
      <div className="space-y-2">
        <div className="text-sm font-medium text-foreground">{title}</div>
        {description ? <p className="text-sm leading-6 text-muted-foreground">{description}</p> : null}
        {action ? <div className="pt-2">{action}</div> : null}
      </div>
    </div>
  );
}

