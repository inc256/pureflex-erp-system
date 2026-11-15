import { useRouter } from "@tanstack/react-router";
import { ChevronDown, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/roles";
import type { CurrentUser } from "@/lib/session";

export function AccountMenu({ me }: { me: CurrentUser }) {
  const router = useRouter();
  const name = me.profile.full_name;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-10 gap-2 rounded-lg px-1.5 hover:bg-muted/70 sm:gap-2.5 sm:px-2"
          aria-label={`Account menu for ${name}`}
        >
          <Avatar className="size-8 ring-2 ring-background">
            <AvatarFallback className="bg-primary text-[11px] font-semibold text-primary-foreground">
              {initials(name)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden max-w-36 flex-col items-start leading-tight md:flex">
            <span className="max-w-36 truncate text-sm font-semibold text-foreground">{name}</span>
            <span className="text-[11px] text-muted-foreground">Account</span>
          </span>
          <ChevronDown className="hidden size-3.5 text-muted-foreground md:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="w-[min(20rem,calc(100vw-1rem))] rounded-xl p-1.5 shadow-lg"
      >
        <DropdownMenuLabel className="p-0 font-normal">
          <div className="flex items-start gap-3 rounded-lg bg-muted/50 p-3">
            <Avatar className="size-10 shrink-0 ring-2 ring-background">
              <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                {initials(name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="min-w-0 truncate text-sm font-semibold text-foreground">{name}</p>
                <span className="inline-flex shrink-0 items-center rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                  Local session · no authentication
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">{me.email}</p>
            </div>
          </div>
          <div className="px-3 pb-1 pt-3">
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <ShieldCheck className="size-3.5" />
              Roles & access
            </p>
            <div className="flex flex-wrap gap-1.5">
              {me.roles.map((role) => (
                <span
                  key={role}
                  className="rounded-md border bg-background px-2 py-1 text-[11px] font-medium text-foreground"
                >
                  {ROLE_LABELS[role]}
                </span>
              ))}
            </div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-2" />
        <DropdownMenuItem
          onSelect={() => router.history.push("/auth")}
          className="min-h-10 rounded-lg px-3 font-medium text-muted-foreground focus:text-destructive"
        >
          <LogOut /> Return to entry page
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
