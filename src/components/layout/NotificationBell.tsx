import { Link, useRouter } from "@tanstack/react-router";
import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { saveRecord, useRecords } from "@/lib/record-store";

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const notifications = useRecords("notifications");
  const count = notifications.filter((n) => !n.isRead && !n.archived).length;
  const items = notifications.filter((n) => !n.archived).slice(0, 8);

  const openItem = (id: string, isRead: boolean) => {
    if (!isRead) saveRecord("notifications", { isRead: true, status: "Read" }, id);
    setOpen(false);
    router.history.push("/notifications");
  };

  const readAll = () => {
    items
      .filter((n) => !n.isRead)
      .forEach((n) => {
        saveRecord("notifications", { isRead: true, status: "Read" }, n.id);
      });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
        >
          <Bell />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-1rem))] p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-semibold">Notifications</p>
          <Button variant="ghost" size="sm" onClick={readAll} disabled={count === 0}>
            <CheckCheck /> Mark all read
          </Button>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              You're all caught up.
            </p>
          ) : (
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n.id, n.isRead)}
                    className={cn(
                      "flex w-full gap-2 border-b px-3 py-2.5 text-left hover:bg-muted",
                      !n.isRead && "bg-primary-soft/50",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        n.isRead ? "bg-transparent" : "bg-primary",
                      )}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        {n.title}
                        {!n.isRead && <span className="sr-only"> (unread)</span>}
                      </span>
                      {n.description && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {n.description}
                        </span>
                      )}
                      <span className="block text-[11px] text-muted-foreground">
                        {n.date.includes("T") ? formatDateTime(n.date) : formatDate(n.date)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="px-3 py-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => setOpen(false)}
          >
            <Link to="/$module" params={{ module: "notifications" }}>
              View all notifications
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
