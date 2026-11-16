import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import {
  BanknoteArrowDown,
  BanknoteArrowUp,
  BriefcaseBusiness,
  CalendarClock,
  CircleAlert,
  Activity,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { closeOverdueProjects, useRecords, type ErpRecord } from "@/lib/record-store";
import { formatDate, formatDateTime, formatMoney, todayEAT } from "@/lib/format";

export const Route = createFileRoute("/dashboard")({
  ssr: false,
  component: () => (
    <AppShell>
      <DashboardPage />
    </AppShell>
  ),
});

function DashboardPage() {
  const router = useRouter();
  const projectRecords = useRecords("projects");
  useEffect(() => {
    closeOverdueProjects(todayEAT());
    const timer = window.setInterval(() => closeOverdueProjects(todayEAT()), 60_000);
    return () => window.clearInterval(timer);
  }, [projectRecords]);
  const projects = projectRecords.filter((row) => !row.archived);
  const invoices = useRecords("invoices").filter(
    (row) => !row.archived && !["Draft", "Awaiting review", "Voided"].includes(row.status),
  );
  const receipts = useRecords("receipts").filter((row) => !row.archived);
  const supplierInvoices = useRecords("supplier-invoices").filter(
    (row) => !row.archived && !["Draft", "Awaiting review", "Paid", "Void"].includes(row.status),
  );
  const vouchers = useRecords("payment-vouchers").filter(
    (row) => !row.archived && row.status === "Paid",
  );
  const issues = useRecords("issues").filter(
    (row) => !row.archived && row.status !== "Resolved" && row.status !== "Closed",
  );
  const quotations = activeDocuments(useRecords("quotations"), ["Accepted", "Declined", "Expired"]);
  const purchaseOrders = activeDocuments(useRecords("lpos"), ["Closed", "Cancelled", "Received"]);
  const customerInvoices = activeDocuments(useRecords("invoices"), ["Paid", "Voided"]);
  const paymentVouchers = activeDocuments(useRecords("payment-vouchers"), [
    "Paid",
    "Rejected",
    "Void",
  ]);
  const deliveries = activeDocuments(useRecords("deliveries"), ["Delivered", "Cancelled"]);
  const recentActivities = useRecords("audit")
    .slice()
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 10);
  const activeDocumentGroups: ActiveDocumentGroup[] = [
    { title: "Quotations", moduleKey: "quotations", rows: quotations },
    { title: "LPO & PO", moduleKey: "lpos", rows: purchaseOrders },
    { title: "Customer invoices", moduleKey: "invoices", rows: customerInvoices },
    { title: "Payment vouchers", moduleKey: "payment-vouchers", rows: paymentVouchers },
    { title: "Delivery notes", moduleKey: "deliveries", rows: deliveries },
  ];
  const dueProjects = projects
    .filter((project) => project.dueDate && !["Completed", "Cancelled"].includes(project.status))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const bidClosed = dueProjects.filter((project) => project.dueDate <= todayEAT());
  const upcoming = dueProjects.length - bidClosed.length;

  const widgetMap = useMemo(
    () => ({
      delivery: (
        <DeliveryWidget
          rows={dueProjects}
          bidClosedCount={bidClosed.length}
          onOpen={() => router.history.push("/projects")}
        />
      ),
      issues: (
        <RecordWidget
          title="Open project issues"
          description="Unresolved operational blockers"
          icon={<CircleAlert className="size-4 text-primary" />}
          rows={issues}
          empty="No open issues yet."
          onOpen={() => router.history.push("/issues")}
        />
      ),
    }),
    [bidClosed.length, dueProjects, issues, router],
  );

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Overview" }, { label: "Dashboard" }]}
        title="Operations overview"
        description="Monitor project activity, financial follow-through, and upcoming work."
      />

      <section aria-labelledby="overview-indicators" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="overview-indicators" className="text-sm font-semibold">
              Key indicators
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              A quick snapshot of current operations
            </p>
          </div>
        </div>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard
            icon={<BriefcaseBusiness aria-hidden="true" />}
            label="Active projects"
            value={String(
              projects.filter((row) => !["Completed", "Closed", "Cancelled"].includes(row.status))
                .length,
            )}
            detail={`${bidClosed.length} projects closed · ${upcoming} upcoming`}
            tone={bidClosed.length ? "warning" : "default"}
            onClick={() => router.history.push("/projects")}
          />
          <MetricCard
            icon={<BanknoteArrowUp aria-hidden="true" />}
            label="Customer invoiced"
            value={sumMoney(invoices)}
            detail={`${sumMoney(receipts)} cash received`}
            onClick={() => router.history.push("/invoices")}
          />
          <MetricCard
            icon={<BanknoteArrowDown aria-hidden="true" />}
            label="Supplier liabilities"
            value={sumMoney(supplierInvoices)}
            detail={`${sumMoney(vouchers)} paid via vouchers`}
            onClick={() => router.history.push("/supplier-invoices")}
          />
        </div>
      </section>

      <section aria-labelledby="dashboard-documents" className="mt-6 space-y-3">
        <div>
          <h2 id="dashboard-documents" className="text-sm font-semibold">
            Documents & activity
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Review open transaction documents and recent record changes.
          </p>
        </div>
        <Tabs defaultValue="documents" className="space-y-4">
          <TabsList aria-label="Dashboard sections">
            <TabsTrigger value="documents">Active documents</TabsTrigger>
            <TabsTrigger value="activities">Recent activities</TabsTrigger>
          </TabsList>
          <TabsContent value="documents">
            <ActiveDocumentTabs
              groups={activeDocumentGroups}
              onOpen={(moduleKey, id) =>
                router.history.push(`/${moduleKey}?record=${encodeURIComponent(id)}`)
              }
              onViewAll={(moduleKey) => router.history.push(`/${moduleKey}`)}
            />
          </TabsContent>
          <TabsContent value="activities">
            <RecentActivitiesCard
              rows={recentActivities}
              onOpen={() => router.history.push("/audit")}
            />
          </TabsContent>
        </Tabs>
      </section>

      <section aria-labelledby="overview-work" className="mt-6 space-y-3">
        <div>
          <h2 id="overview-work" className="text-sm font-semibold">
            Delivery and issues
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Keep track of deadlines and active project blockers
          </p>
        </div>
        <div className="grid min-w-0 items-stretch gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(20rem,1fr)]">
          <div className="min-w-0">{widgetMap.delivery}</div>
          <div className="min-w-0">{widgetMap.issues}</div>
        </div>
      </section>
    </div>
  );
}

type ActiveDocumentGroup = {
  title: string;
  moduleKey: string;
  rows: ErpRecord[];
};

function activeDocuments(records: ErpRecord[], inactiveStatuses: string[]) {
  const inactive = new Set(inactiveStatuses.map((status) => status.toLowerCase()));
  return records
    .filter((record) => !record.archived && !inactive.has(record.status.toLowerCase()))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

function ActiveDocumentTabs({
  groups,
  onOpen,
  onViewAll,
}: {
  groups: ActiveDocumentGroup[];
  onOpen: (moduleKey: string, id: string) => void;
  onViewAll: (moduleKey: string) => void;
}) {
  return (
    <Tabs defaultValue={groups[0]?.moduleKey ?? ""} className="space-y-3">
      <TabsList aria-label="Document types" className="h-auto w-full flex-wrap justify-start gap-1">
        {groups.map((group) => (
          <TabsTrigger key={group.moduleKey} value={group.moduleKey}>
            {group.title} <span className="ml-1 text-xs">({group.rows.length})</span>
          </TabsTrigger>
        ))}
      </TabsList>
      {groups.map((group) => (
        <TabsContent key={group.moduleKey} value={group.moduleKey}>
          <Card>
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle className="text-base">{group.title}</CardTitle>
                <CardDescription>{group.rows.length} active</CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onViewAll(group.moduleKey)}
              >
                View all
              </Button>
            </CardHeader>
            <CardContent>
              {group.rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No active {group.title.toLowerCase()}.
                </p>
              ) : (
                <ul className="divide-y">
                  {group.rows.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => onOpen(group.moduleKey, row.id)}
                        className="flex w-full min-w-0 items-center justify-between gap-3 py-3 text-left hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">{row.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {group.moduleKey === "lpos"
                              ? `${String(row["orderType"] || "LPO")} · `
                              : ""}
                            {row.reference}
                            {row.counterparty ? ` · ${row.counterparty}` : ""}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <StatusBadge label={row.status || "Active"} tone="neutral" />
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {formatDate(row.dueDate || row.date)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      ))}
    </Tabs>
  );
}

function RecentActivitiesCard({ rows, onOpen }: { rows: ErpRecord[]; onOpen: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="size-4" /> Recent activities
        </CardTitle>
        <CardDescription>Latest changes recorded across the system</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No recent activities.</p>
        ) : (
          <ul className="divide-y">
            {rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={onOpen}
                  className="flex w-full items-start justify-between gap-3 py-3 text-left hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={row.category || "Activity"} tone="neutral" />
                      <span className="truncate text-sm font-medium">{row.title}</span>
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {row.counterparty}
                      {row.description ? ` · ${row.description}` : ""}
                      {row.owner ? ` · by ${row.owner}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs text-muted-foreground">
                    {formatDateTime(row.date)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function MetricCard({
  icon,
  label,
  value,
  detail,
  tone = "default",
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  tone?: "default" | "warning";
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group min-w-0 rounded-xl border bg-card p-5 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-medium text-muted-foreground">{label}</p>
        <span
          className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
            tone === "warning"
              ? "bg-warning-soft text-warning-foreground"
              : "bg-primary-soft text-primary"
          } [&>svg]:size-4`}
        >
          {icon}
        </span>
      </div>
      <p
        className={`mt-4 break-words text-xl font-semibold tracking-tight tabular sm:text-2xl ${tone === "warning" ? "text-warning-foreground" : "text-foreground"}`}
      >
        {value}
      </p>
      <p className="mt-1 line-clamp-2 min-h-8 text-xs leading-4 text-muted-foreground">{detail}</p>
    </button>
  );
}

function DeliveryWidget({
  rows,
  bidClosedCount,
  onOpen,
}: {
  rows: ErpRecord[];
  bidClosedCount: number;
  onOpen: () => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="size-4" /> Project delivery
          </CardTitle>
          <CardDescription>Upcoming and closed project deadlines</CardDescription>
        </div>
        {bidClosedCount > 0 && (
          <StatusBadge
            label={`${bidClosedCount} project${bidClosedCount === 1 ? "" : "s"} closed`}
            tone="danger"
          />
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No open project deadlines.</p>
        ) : (
          rows.slice(0, 5).map((row) => (
            <button
              key={row.id}
              onClick={onOpen}
              className={`flex w-full items-center justify-between gap-3 rounded-md border p-3 text-left transition-colors ${
                row.status === "Closed"
                  ? "border-destructive/40 bg-destructive/5 hover:bg-destructive/10"
                  : "hover:bg-muted/50"
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{row.title}</span>
                <span className="text-xs text-muted-foreground">
                  {row.reference} · {row.owner}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm tabular">{formatDate(row.dueDate)}</span>
                <span
                  className={`text-xs ${
                    row.status === "Closed"
                      ? "font-semibold text-destructive"
                      : "text-muted-foreground"
                  }`}
                >
                  {row.status === "Closed" ? "Closed" : row.status}
                </span>
              </span>
            </button>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function RecordWidget({
  title,
  description,
  icon,
  rows,
  empty,
  onOpen,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  rows: ErpRecord[];
  empty: string;
  onOpen: () => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-3 space-y-0">
        <span className="mt-1">{icon}</span>
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y">
            {rows.slice(0, 4).map((row) => (
              <li key={row.id}>
                <button
                  onClick={onOpen}
                  className="flex w-full items-start justify-between gap-3 py-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{row.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {row.reference} · {row.counterparty}
                    </span>
                  </span>
                  <StatusBadge
                    label={row.status}
                    tone={
                      row.status === "Awaiting review" || row.status === "Open"
                        ? "warning"
                        : "neutral"
                    }
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function sumMoney(rows: ErpRecord[]) {
  const totalUGX = rows.reduce((sum, row) => {
    const rate = row.currency === "UGX" ? 1 : Number(row["exchangeRate"] || 0);
    return sum + Number(row.amount || 0) * rate;
  }, 0);
  return formatMoney(totalUGX, "UGX", 0);
}
