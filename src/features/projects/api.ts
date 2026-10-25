import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { ConflictError } from "@/lib/errors";

export type ProjectOverview = Database["public"]["Views"]["project_overview"]["Row"];
export type Project = Database["public"]["Tables"]["projects"]["Row"];
export type ProjectEvent = Database["public"]["Tables"]["project_events"]["Row"];

export const projectKeys = {
  all: ["projects"] as const,
  list: (archived: boolean) => ["projects", "list", archived] as const,
  mine: (userId: string) => ["projects", "mine", userId] as const,
  detail: (id: string) => ["projects", "detail", id] as const,
  members: (id: string) => ["projects", "members", id] as const,
  events: (id: string) => ["projects", "events", id] as const,
};

export const projectsQuery = (archived = false) =>
  queryOptions({
    queryKey: projectKeys.list(archived),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_overview")
        .select("*")
        .eq("is_archived", archived)
        .order("deadline", { ascending: true })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });

export const myProjectsQuery = (userId: string) =>
  queryOptions({
    queryKey: projectKeys.mine(userId),
    queryFn: async () => {
      const { data: memberRows, error: mErr } = await supabase
        .from("project_members")
        .select("project_id")
        .eq("user_id", userId);
      if (mErr) throw mErr;
      const ids = (memberRows ?? []).map((m) => m.project_id);
      let q = supabase.from("project_overview").select("*").eq("is_archived", false);
      q = ids.length
        ? q.or(`lead_id.eq.${userId},id.in.(${ids.join(",")})`)
        : q.eq("lead_id", userId);
      const { data, error } = await q.order("deadline");
      if (error) throw error;
      return data;
    },
  });

export const projectQuery = (id: string) =>
  queryOptions({
    queryKey: projectKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_overview")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const projectMembersQuery = (id: string) =>
  queryOptions({
    queryKey: projectKeys.members(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_members")
        .select(
          "user_id, added_at, profile:profiles!project_members_user_id_fkey(id, full_name, email, job_title, is_active)",
        )
        .eq("project_id", id);
      if (error) throw error;
      return data;
    },
  });

export const projectEventsQuery = (id: string) =>
  queryOptions({
    queryKey: projectKeys.events(id),
    queryFn: async () => {
      const [ev, cm] = await Promise.all([
        supabase
          .from("project_events")
          .select("*, actor:profiles!project_events_actor_id_fkey(full_name)")
          .eq("project_id", id)
          .order("created_at", { ascending: false })
          .limit(500),
        supabase
          .from("project_comments")
          .select("*, author:profiles!project_comments_author_id_fkey(full_name)")
          .eq("project_id", id)
          .not("event_id", "is", null)
          .order("created_at"),
      ]);
      if (ev.error) throw ev.error;
      if (cm.error) throw cm.error;
      return { events: ev.data, replies: cm.data };
    },
  });

export type ProjectInput = {
  name: string;
  customer_id: string | null;
  description: string | null;
  start_date: string | null;
  deadline: string;
  lead_id: string | null;
  category_id: string | null;
  status_id: string;
  estimated_budget: number | null;
  budget_currency: string;
};

export async function createProject(input: ProjectInput, memberIds: string[]) {
  const { data, error } = await supabase
    .from("projects")
    .insert(input)
    .select("id, reference")
    .single();
  if (error) throw error;
  if (memberIds.length) {
    const { error: mErr } = await supabase
      .from("project_members")
      .insert(memberIds.map((user_id) => ({ project_id: data.id, user_id })));
    if (mErr) throw mErr;
  }
  return data;
}

/** Optimistic-concurrency update: fails with ConflictError if someone else saved first. */
export async function updateProject(
  id: string,
  version: number,
  input: Omit<ProjectInput, "deadline" | "status_id">,
) {
  const { data, error } = await supabase
    .from("projects")
    .update(input)
    .eq("id", id)
    .eq("version", version)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new ConflictError();
}

export async function setProjectMembers(projectId: string, current: string[], next: string[]) {
  const toAdd = next.filter((u) => !current.includes(u));
  const toRemove = current.filter((u) => !next.includes(u));
  if (toAdd.length) {
    const { error } = await supabase
      .from("project_members")
      .insert(toAdd.map((user_id) => ({ project_id: projectId, user_id })));
    if (error) throw error;
  }
  if (toRemove.length) {
    const { error } = await supabase
      .from("project_members")
      .delete()
      .eq("project_id", projectId)
      .in("user_id", toRemove);
    if (error) throw error;
  }
}

export async function updateProjectStatus(args: {
  projectId: string;
  statusId: string;
  description: string;
  kind?: "progress" | "status_change";
  overrideReason?: string;
}) {
  const { error } = await supabase.rpc("update_project_status", {
    _project_id: args.projectId,
    _status_id: args.statusId,
    _description: args.description,
    _kind: args.kind ?? "progress",
    ...(args.overrideReason ? { _override_reason: args.overrideReason } : {}),
  });
  if (error) throw error;
}

export async function changeDeadline(projectId: string, deadline: string, reason: string) {
  const { error } = await supabase.rpc("change_project_deadline", {
    _project_id: projectId,
    _deadline: deadline,
    _reason: reason,
  });
  if (error) throw error;
}

export async function setArchived(projectId: string, archived: boolean, reason: string) {
  const { error } = await supabase.rpc("set_project_archived", {
    _project_id: projectId,
    _archived: archived,
    _reason: reason,
  });
  if (error) throw error;
}

export async function duplicateProject(projectId: string, name: string, deadline: string) {
  const { data, error } = await supabase.rpc("duplicate_project", {
    _project_id: projectId,
    _name: name,
    _deadline: deadline,
  });
  if (error) throw error;
  return data as string;
}

export async function addComment(
  projectId: string,
  body: string,
  eventId: string | null,
  authorId: string,
) {
  const { error } = await supabase
    .from("project_comments")
    .insert({ project_id: projectId, body, event_id: eventId, author_id: authorId });
  if (error) throw error;
}

/** Urgency-first ordering: overdue, then due soonest, open urgent issues break ties; closed last. */
export function urgencyCompare(a: ProjectOverview, b: ProjectOverview): number {
  const closedA = a.status_is_completed || a.status_is_cancelled ? 1 : 0;
  const closedB = b.status_is_completed || b.status_is_cancelled ? 1 : 0;
  if (closedA !== closedB) return closedA - closedB;
  const dA = a.days_to_deadline ?? 0;
  const dB = b.days_to_deadline ?? 0;
  if (dA !== dB) return dA - dB;
  return (b.urgent_issues ?? 0) - (a.urgent_issues ?? 0);
}
