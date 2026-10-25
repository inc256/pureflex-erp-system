import { queryOptions, useQuery } from "@tanstack/react-query";

export type AppRole = "admin" | "executive_manager" | "finance" | "technical";
export type Profile = { full_name: string; is_active: boolean };

export type CurrentUser = {
  id: string;
  email: string;
  profile: Profile;
  roles: AppRole[];
  isStaff: boolean;
  isAdmin: boolean;
  isManager: boolean;
  hasRole: (role: AppRole) => boolean;
};

const demoRoles: AppRole[] = ["admin", "executive_manager", "finance", "technical"];

export const demoUser: CurrentUser = {
  id: "demo-user",
  email: "miriam@pureflex.ug",
  profile: { full_name: "Miriam Atim", is_active: true },
  roles: demoRoles,
  isStaff: true,
  isAdmin: true,
  isManager: true,
  hasRole: (role) => demoRoles.includes(role),
};

export const currentUserQuery = queryOptions({
  queryKey: ["current-user", "demo"],
  staleTime: Infinity,
  queryFn: async () => demoUser,
});

export function useCurrentUser() {
  return useQuery(currentUserQuery);
}
