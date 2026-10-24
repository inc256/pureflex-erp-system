import { Outlet } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { GlobalSearch } from "@/components/layout/GlobalSearch";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { AccountMenu, useSignOut } from "@/components/layout/AccountMenu";
import { BrandMark } from "@/components/layout/BrandMark";
import { ErrorState, PageLoading } from "@/components/common/States";
import { useCurrentUser } from "@/lib/session";

export function AppShell() {
  const { data: me, isLoading, error, refetch } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <PageLoading />
      </div>
    );
  }
  if (error || !me) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <ErrorState error={error ?? "Your session could not be loaded."} onRetry={() => refetch()} />
      </div>
    );
  }
  if (!me.isStaff) return <NoAccess deactivated={me.profile?.is_active === false} />;

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar me={me} />
        <SidebarInset className="min-w-0 bg-background">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-card/95 px-3 backdrop-blur sm:px-4">
            <SidebarTrigger aria-label="Toggle navigation" />
            <Separator orientation="vertical" className="mx-1 h-5" />
            <div className="min-w-0 flex-1">
              <GlobalSearch />
            </div>
            <NotificationBell userId={me.id} />
            <AccountMenu me={me} />
          </header>
          <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}

function NoAccess({ deactivated }: { deactivated: boolean }) {
  const signOut = useSignOut();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <BrandMark />
      <div className="rounded-full bg-warning-soft p-3 text-warning-foreground">
        <ShieldAlert className="size-6" />
      </div>
      <h1 className="text-xl font-semibold">{deactivated ? "Your account is deactivated" : "Your account has no access yet"}</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {deactivated
          ? "Your history is preserved, but you can no longer use the system. Contact your system administrator if this is unexpected."
          : "A system administrator needs to assign you a role (Executive Manager, Finance or Technical) before you can use Pureflex ERP."}
      </p>
      <Button variant="outline" onClick={signOut}>
        Sign out
      </Button>
    </div>
  );
}
