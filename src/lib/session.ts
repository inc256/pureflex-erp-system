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

const localRoles: AppRole[] = ["admin", "executive_manager", "finance", "technical"];

export const localUser: CurrentUser = {
  id: "local-user",
  email: "",
  profile: { full_name: "Local user", is_active: true },
  roles: localRoles,
  isStaff: true,
  isAdmin: true,
  isManager: true,
  hasRole: (role) => localRoles.includes(role),
};

export const currentUserQuery = queryOptions({
  queryKey: ["current-user", "local"],
  staleTime: Infinity,
  queryFn: async () => localUser,
});

export function useCurrentUser() {
  return useQuery(currentUserQuery);
}
