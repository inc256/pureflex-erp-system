import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const notificationKeys = {
  all: ["notifications"] as const,
  list: (userId: string) => ["notifications", "list", userId] as const,
  unread: (userId: string) => ["notifications", "unread", userId] as const,
};

export const notificationsQuery = (userId: string) =>
  queryOptions({
    queryKey: notificationKeys.list(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return data;
    },
  });

export const unreadCountQuery = (userId: string) =>
  queryOptions({
    queryKey: notificationKeys.unread(userId),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("is_read", false);
      if (error) throw error;
      return count ?? 0;
    },
  });

export async function setRead(ids: string[], isRead: boolean) {
  if (!ids.length) return;
  const { error } = await supabase.from("notifications").update({ is_read: isRead }).in("id", ids);
  if (error) throw error;
}

export async function markAllRead(userId: string) {
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false);
  if (error) throw error;
}

export const NOTIFICATION_CATEGORIES = [
  {
    key: "issue",
    label: "Project issues",
    description: "Assigned to you, severity raised, or resolved",
  },
  {
    key: "deadline",
    label: "Project deadlines",
    description: "Upcoming and overdue deadlines on your projects",
  },
  {
    key: "approval",
    label: "Approvals",
    description: "Documents waiting for your decision (coming with Approvals)",
  },
  {
    key: "finance",
    label: "Finance",
    description: "Overdue receivables and payables (coming with invoicing)",
  },
] as const;
