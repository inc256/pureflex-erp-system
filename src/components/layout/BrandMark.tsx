import { cn } from "@/lib/utils";

/** Pureflex wordmark built from CSS (no image assets). */
export function BrandMark({ variant = "light", compact }: { variant?: "light" | "dark"; compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-primary text-primary-foreground">
        <span className="text-sm font-bold">P</span>
        <span className="absolute bottom-0 right-0 h-1.5 w-full bg-secondary" aria-hidden />
      </div>
      {!compact && (
        <div className="leading-tight">
          <p className={cn("text-sm font-semibold tracking-tight", variant === "dark" ? "text-sidebar-accent-foreground" : "text-foreground")}>
            Pureflex
          </p>
          <p className={cn("text-[11px] uppercase tracking-[0.14em]", variant === "dark" ? "text-sidebar-muted" : "text-muted-foreground")}>
            ERP System
          </p>
        </div>
      )}
    </div>
  );
}
