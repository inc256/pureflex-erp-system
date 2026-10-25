import { useRouter, useRouterState } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { BrandMark } from "@/components/layout/BrandMark";
import { NAV_GROUPS, type NavGroup, type NavItem } from "@/lib/navigation";
import type { CurrentUser } from "@/lib/session";
import { cn } from "@/lib/utils";

function canSee(item: NavItem, me: CurrentUser) {
  if (item.access === "admin") return me.isAdmin;
  if (item.access === "manager") return me.isManager;
  return true;
}

export function AppSidebar({ me }: { me: CurrentUser }) {
  const router = useRouter();
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (url: string) => pathname === url || pathname.startsWith(url + "/");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-0 py-3">
        <button
          onClick={() => router.history.push("/dashboard")}
          className="flex w-full items-center justify-start"
          aria-label="Pureflex ERP dashboard"
        >
          <BrandMark variant="dark" compact={collapsed} transparent />
        </button>
      </SidebarHeader>
      <SidebarContent className="py-2">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((i) => canSee(i, me));
          if (!items.length) return null;
          return (
            <NavSection
              key={group.label}
              group={{ ...group, items }}
              collapsed={collapsed}
              isActive={isActive}
              onNavigate={(url) => {
                router.history.push(url);
                if (isMobile) setOpenMobile(false);
              }}
            />
          );
        })}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}

function NavSection({
  group,
  collapsed,
  isActive,
  onNavigate,
}: {
  group: NavGroup;
  collapsed: boolean;
  isActive: (url: string) => boolean;
  onNavigate: (url: string) => void;
}) {
  const containsActive = group.items.some((i) => isActive(i.url));
  const [open, setOpen] = useState(true);
  const effectiveOpen = open || containsActive;

  const menu = (
    <SidebarMenu>
      {group.items.map((item) => (
        <SidebarMenuItem key={item.url}>
          <SidebarMenuButton asChild isActive={isActive(item.url)} tooltip={item.title}>
            <button
              onClick={() => onNavigate(item.url)}
              className="flex w-full items-center gap-2 text-left"
            >
              <item.icon />
              <span>{item.title}</span>
            </button>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );

  if (collapsed) {
    return (
      <SidebarGroup className="py-1">
        <SidebarGroupContent>{menu}</SidebarGroupContent>
      </SidebarGroup>
    );
  }

  return (
    <Collapsible open={effectiveOpen} onOpenChange={setOpen}>
      <SidebarGroup className="py-1">
        <SidebarGroupLabel asChild className="text-sidebar-muted">
          <CollapsibleTrigger className="flex w-full items-center justify-between text-[11px] uppercase tracking-[0.12em] hover:text-sidebar-foreground">
            {group.label}
            <ChevronDown
              className={cn("size-3.5 transition-transform", !effectiveOpen && "-rotate-90")}
              aria-hidden
            />
          </CollapsibleTrigger>
        </SidebarGroupLabel>
        <CollapsibleContent>
          <SidebarGroupContent>{menu}</SidebarGroupContent>
        </CollapsibleContent>
      </SidebarGroup>
    </Collapsible>
  );
}
