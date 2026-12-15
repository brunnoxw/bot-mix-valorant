import { cn } from "@/lib/utils";

type IconType = React.ComponentType<{ className?: string }>;

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  icon: Icon,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: string;
  icon?: IconType;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <Icon className="size-5" />
          </span>
        )}
        <div className="min-w-0 space-y-0.5">
          {eyebrow && <p className="text-[10px] font-bold tracking-[0.2em] text-primary/60 uppercase">{eyebrow}</p>}
          <h1 className="truncate pt-1 text-4xl font-display uppercase leading-none tracking-wide sm:text-[2.75rem]">{title}</h1>
          {description && <div className="text-sm leading-relaxed text-muted-foreground/70">{description}</div>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: IconType;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/40 bg-background/30 p-10 text-center", className)}>
      <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
        <Icon className="size-6" />
      </span>
      <p className="font-semibold">{title}</p>
      {description && <div className="mt-1 max-w-sm text-sm text-muted-foreground/60">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
