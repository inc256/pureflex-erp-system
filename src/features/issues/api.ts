import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { ConflictError } from "@/lib/errors";

export type Issue = Database["public"]["Tables"]["project_issues"]["Row"];
export type IssueSeverity = Database["public"]["Enums"]["issue_severity"];
export type IssueStatus = Database["public"]["Enums"]["issue_status"];

const ISSUE_SELECT =
  "*, project:projects!project_issues_project_id_fkey(id, reference, name), responsible:profiles!project_issues_responsible_id_fkey(id, full_name)";

export const issueKeys = {
  all: ["issues"] as const,
  list: () => ["issues", "list"] as const,
  byProject: (projectId: string) => ["issues", "project", projectId] as const,
};

export const issuesQuery = () =>
  queryOptions({
    queryKey: issueKeys.list(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_issues")
        .select(ISSUE_SELECT)
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });

export const projectIssuesQuery = (projectId: string) =>
  queryOptions({
    queryKey: issueKeys.byProject(projectId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_issues")
        .select(ISSUE_SELECT)
        .eq("project_id", projectId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export type IssueWithRefs = Awaited<
  ReturnType<ReturnType<typeof issuesQuery>["queryFn"] & {}>
>[number];

export type IssueInput = {
  project_id: string;
  issue_date: string;
  title: string;
  description: string | null;
  severity: IssueSeverity;
  responsible_id: string | null;
};

export async function createIssue(input: IssueInput) {
  const { data, error } = await supabase
    .from("project_issues")
    .insert(input)
    .select("id, reference")
    .single();
  if (error) throw error;
  return data;
}

export async function updateIssue(
  id: string,
  version: number,
  input: Partial<IssueInput> & { status?: IssueStatus; resolution_notes?: string | null },
) {
  const { data, error } = await supabase
    .from("project_issues")
    .update(input)
    .eq("id", id)
    .eq("version", version)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new ConflictError();
}
