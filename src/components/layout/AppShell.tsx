import { Outlet } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { GlobalSearch } from "@/components/layout/GlobalSearch";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { AccountMenu } from "@/components/layout/AccountMenu";
import { useCurrentUser } from "@/lib/session";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function AppShell({ children }: { children?: ReactNode }) {
  const { data: me } = useCurrentUser();

  if (!me) return null;

  return (
    <SidebarProvider>
      <div className="flex min-h-dvh w-full min-w-0">
        <AppSidebar me={me} />
        <SidebarInset className="min-w-0 bg-background">
          <header className="sticky top-0 z-20 flex h-14 min-w-0 items-center gap-1 border-b bg-card/95 px-1.5 backdrop-blur sm:gap-2 sm:px-4">
            <SidebarTrigger aria-label="Toggle navigation" />
            <Separator orientation="vertical" className="mx-0.5 h-5 shrink-0 sm:mx-1" />
            <div className="min-w-0 flex-1" />
            <GlobalSearch />
            <ThemeToggle />
            <NotificationBell />
            <AccountMenu me={me} />
          </header>
          <main className="mx-auto w-full min-w-0 max-w-[1400px] flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
            {children ?? <Outlet />}
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
