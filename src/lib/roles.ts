import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: "System Administrator",
  executive_manager: "Executive Manager",
  finance: "Finance",
  technical: "Technical",
};

export const BUSINESS_ROLES: AppRole[] = ["executive_manager", "finance", "technical"];
export const ALL_ROLES: AppRole[] = ["admin", ...BUSINESS_ROLES];

export type DashboardKind = "executive" | "finance" | "technical";

/** Starting dashboard for a user; roles are starting views, not barriers. */
export function defaultDashboard(roles: AppRole[]): DashboardKind {
  if (roles.includes("executive_manager") || roles.includes("admin")) return "executive";
  if (roles.includes("finance")) return "finance";
  return "technical";
}
