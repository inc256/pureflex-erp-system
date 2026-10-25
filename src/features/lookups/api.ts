import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ProjectStatus = Database["public"]["Tables"]["project_statuses"]["Row"];
export type ProjectCategory = Database["public"]["Tables"]["project_categories"]["Row"];
export type Currency = Database["public"]["Tables"]["currencies"]["Row"];
export type CompanySettings = Database["public"]["Tables"]["company_settings"]["Row"];
export type StaffMember = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  "id" | "full_name" | "email" | "is_active" | "job_title"
>;

export const statusesQuery = queryOptions({
  queryKey: ["lookup", "project_statuses"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("project_statuses").select("*").order("sort_order");
    if (error) throw error;
    return data;
  },
});

export const categoriesQuery = queryOptions({
  queryKey: ["lookup", "project_categories"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("project_categories")
      .select("*")
      .order("sort_order");
    if (error) throw error;
    return data;
  },
});

export const currenciesQuery = queryOptions({
  queryKey: ["lookup", "currencies"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("currencies").select("*").order("sort_order");
    if (error) throw error;
    return data;
  },
});

export const companyQuery = queryOptions({
  queryKey: ["lookup", "company"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("company_settings")
      .select("*")
      .eq("id", 1)
      .single();
    if (error) throw error;
    return data;
  },
});

export const staffQuery = queryOptions({
  queryKey: ["lookup", "staff"],
  staleTime: 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, is_active, job_title")
      .order("full_name");
    if (error) throw error;
    return data as StaffMember[];
  },
});
