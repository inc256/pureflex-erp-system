import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { AppRole } from "@/lib/roles";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export type CurrentUser = {
  id: string;
  email: string;
  profile: Profile | null;
  roles: AppRole[];
  isStaff: boolean;
  isAdmin: boolean;
  isManager: boolean;
  hasRole: (role: AppRole) => boolean;
};

export const currentUserQuery = queryOptions({
  queryKey: ["current-user"],
  staleTime: 60_000,
  queryFn: async (): Promise<CurrentUser | null> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const [profileRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    if (profileRes.error) throw profileRes.error;
    if (rolesRes.error) throw rolesRes.error;
    const roles = (rolesRes.data ?? []).map((r) => r.role);
    const profile = profileRes.data;
    const isStaff = Boolean(profile?.is_active) && roles.length > 0;
    return {
      id: user.id,
      email: user.email ?? "",
      profile,
      roles,
      isStaff,
      isAdmin: isStaff && roles.includes("admin"),
      isManager: isStaff && (roles.includes("admin") || roles.includes("executive_manager")),
      hasRole: (role) => roles.includes(role),
    };
  },
});

export function useCurrentUser() {
  return useQuery(currentUserQuery);
}
