import { cn } from "@/lib/utils";
import logo from "@/assets/logo.png";

export function BrandMark({
  variant = "light",
  compact,
  transparent,
}: {
  variant?: "light" | "dark";
  compact?: boolean;
  transparent?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center",
        compact ? "size-8" : "h-10 w-36",
        !transparent &&
          cn(
            "bg-white",
            compact ? "rounded-md p-0.5" : "rounded-md p-1",
            variant === "dark" ? "shadow-sm" : "ring-1 ring-border",
          ),
      )}
    >
      <img src={logo} alt="Pureflex Systems" className="size-full object-contain" />
    </div>
  );
}
