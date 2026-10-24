import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { markAllRead, notificationKeys, notificationsQuery, setRead, unreadCountQuery } from "@/features/notifications/api";
import { formatDateTime } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

export function NotificationBell({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const unread = useQuery(unreadCountQuery(userId));
  const list = useQuery({ ...notificationsQuery(userId), enabled: open });

  const refresh = () => qc.invalidateQueries({ queryKey: notificationKeys.all });

  const openItem = async (id: string, link: string | null, isRead: boolean) => {
    if (!isRead) await setRead([id], true).catch(() => undefined);
    refresh();
    setOpen(false);
    if (link) router.history.push(link);
  };

  const readAll = async () => {
    try {
      await markAllRead(userId);
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const count = unread.data ?? 0;
  const items = (list.data ?? []).slice(0, 8);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={count ? `Notifications, ${count} unread` : "Notifications"}>
          <Bell />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[22rem] p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-semibold">Notifications</p>
          <Button variant="ghost" size="sm" onClick={readAll} disabled={count === 0}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {list.isLoading ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : list.error ? (
            <p className="px-3 py-6 text-center text-sm text-primary">{errorMessage(list.error)}</p>
          ) : items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">You're all caught up.</p>
          ) : (
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n.id, n.link, n.is_read)}
                    className={cn("flex w-full gap-2 border-b px-3 py-2.5 text-left hover:bg-muted", !n.is_read && "bg-primary-soft/50")}
                  >
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-primary")} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        {n.title}
                        {!n.is_read && <span className="sr-only"> (unread)</span>}
                      </span>
                      {n.body && <span className="block truncate text-xs text-muted-foreground">{n.body}</span>}
                      <span className="block text-[11px] text-muted-foreground">{formatDateTime(n.created_at)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="px-3 py-2">
          <Button asChild variant="outline" size="sm" className="w-full" onClick={() => setOpen(false)}>
            <Link to="/notifications">View all notifications</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
