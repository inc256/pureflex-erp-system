import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCheck,
  CircleAlert,
  LayoutDashboard,
  Settings2,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDemoRecords, type DemoRecord } from "@/lib/demo-store";
import { formatDate, formatMoney, todayEAT } from "@/lib/format";

export const Route = createFileRoute("/dashboard")({
  ssr: false,
  component: () => (
    <AppShell>
      <DashboardPage />
    </AppShell>
  ),
});

type WidgetId = "delivery" | "budgets" | "finance" | "approvals" | "issues" | "documents";
const WIDGETS: { id: WidgetId; title: string }[] = [
  { id: "delivery", title: "Project delivery" },
  { id: "budgets", title: "Project budgets vs actual" },
  { id: "finance", title: "Financial position" },
  { id: "approvals", title: "Approval inbox" },
  { id: "issues", title: "Project issues" },
  { id: "documents", title: "Recent documents" },
];
const PREF_KEY = "pureflex-dashboard-widgets:v1";

function DashboardPage() {
  const router = useRouter();
  const projects = useDemoRecords("projects").filter((row) => !row.archived);
  const invoices = useDemoRecords("invoices").filter(
    (row) => !row.archived && !["Draft", "Awaiting review", "Voided"].includes(row.status),
  );
  const receipts = useDemoRecords("receipts").filter((row) => !row.archived);
  const supplierInvoices = useDemoRecords("supplier-invoices").filter(
    (row) => !row.archived && !["Draft", "Awaiting review", "Paid", "Void"].includes(row.status),
  );
  const vouchers = useDemoRecords("payment-vouchers").filter(
    (row) => !row.archived && row.status === "Paid",
  );
  const approvals = useDemoRecords("approvals").filter(
    (row) => !row.archived && row.status === "Awaiting review",
  );
  const issues = useDemoRecords("issues").filter(
    (row) => !row.archived && row.status !== "Resolved" && row.status !== "Closed",
  );
  const documents = useDemoRecords("documents").filter((row) => !row.archived);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [widgetOrder, setWidgetOrder] = useState<WidgetId[]>(WIDGETS.map((widget) => widget.id));

  useEffect(() => {
    const savedWidgets = window.localStorage.getItem(PREF_KEY);
    if (!savedWidgets) return;
    try {
      const parsed = JSON.parse(savedWidgets) as { order?: WidgetId[] };
      if (parsed.order?.every((id) => WIDGETS.some((widget) => widget.id === id))) {
        setWidgetOrder([
          ...parsed.order,
          ...WIDGETS.map((widget) => widget.id).filter((id) => !parsed.order?.includes(id)),
        ]);
      }
    } catch (error) {
      console.error("Unable to read saved dashboard preferences.", error);
    }
  }, []);

  const saveWidgets = (order: WidgetId[]) => {
    setWidgetOrder(order);
    window.localStorage.setItem(PREF_KEY, JSON.stringify({ order }));
  };

  const dueProjects = projects
    .filter((project) => project.dueDate && !["Completed", "Cancelled"].includes(project.status))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdue = dueProjects.filter((project) => project.dueDate < todayEAT());

  const widgetMap = useMemo(
    () => ({
      delivery: (
        <DeliveryWidget
          rows={dueProjects}
          overdueCount={overdue.length}
          onOpen={() => router.history.push("/projects")}
        />
      ),
      budgets: <BudgetWidget rows={projects} onOpen={() => router.history.push("/projects")} />,
      finance: (
        <FinanceWidget
          invoices={invoices}
          receipts={receipts}
          suppliers={supplierInvoices}
          payments={vouchers}
          onOpen={(path) => router.history.push(path)}
        />
      ),
      approvals: (
        <RecordWidget
          title="Approval inbox"
          description="Items that need a decision"
          icon={<CheckCheck className="size-4 text-warning-foreground" />}
          rows={approvals}
          empty="No records are awaiting review."
          onOpen={() => router.history.push("/approvals")}
        />
      ),
      issues: (
        <RecordWidget
          title="Open project issues"
          description="Unresolved operational blockers"
          icon={<CircleAlert className="size-4 text-primary" />}
          rows={issues}
          empty="No open issues in the demo data."
          onOpen={() => router.history.push("/issues")}
        />
      ),
      documents: (
        <RecordWidget
          title="Recent documents"
          description="Latest linked document metadata"
          icon={<LayoutDashboard className="size-4 text-muted-foreground" />}
          rows={documents.slice(0, 4)}
          empty="No document metadata available."
          onOpen={() => router.history.push("/documents")}
        />
      ),
    }),
    [
      approvals,
      documents,
      dueProjects,
      invoices,
      issues,
      overdue.length,
      projects,
      receipts,
      router,
      supplierInvoices,
      vouchers,
    ],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        crumbs={[{ label: "Overview" }, { label: "Dashboard" }]}
        title="Operations overview"
        description="A clear view of projects, delivery commitments and financial follow-through."
        actions={
          <Button variant="outline" onClick={() => setSettingsOpen(true)}>
            <Settings2 /> Configure dashboard
          </Button>
        }
      />

      <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Active projects"
          value={String(
            projects.filter((row) => !["Completed", "Cancelled"].includes(row.status)).length,
          )}
          detail={`${overdue.length} overdue · ${dueProjects.length - overdue.length} upcoming`}
          tone={overdue.length ? "warning" : "default"}
          onClick={() => router.history.push("/projects")}
        />
        <MetricCard
          label="Customer invoiced"
          value={sumMoney(invoices)}
          detail={`${sumMoney(receipts)} cash received · demo sample`}
          onClick={() => router.history.push("/invoices")}
        />
        <MetricCard
          label="Supplier liabilities"
          value={sumMoney(supplierInvoices)}
          detail={`${sumMoney(vouchers)} paid via vouchers · demo sample`}
          onClick={() => router.history.push("/supplier-invoices")}
        />
        <MetricCard
          label="Awaiting approval"
          value={String(approvals.length)}
          detail="Decisions require a reason"
          tone={approvals.length ? "warning" : "default"}
          onClick={() => router.history.push("/approvals")}
        />
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        {widgetOrder.map((id) => (
          <div key={id} className="min-w-0">
            {widgetMap[id]}
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning-foreground">
        UGX summaries use sample local data only. Invoiced amounts, cash received, supplier
        liabilities and payments are shown separately. No live accounting or backend calculations
        are connected.
      </div>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dashboard widgets</DialogTitle>
            <DialogDescription>
              All overview widgets stay visible. Adjust their order; your choice is saved in this
              browser.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {widgetOrder.map((id, index) => {
              const widget = WIDGETS.find((item) => item.id === id)!;
              return (
                <div key={id} className="flex items-center gap-2 rounded-md border p-2">
                  <span className="flex-1 text-sm font-medium">{widget.title}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${widget.title} up`}
                    disabled={index === 0}
                    onClick={() => setWidgetOrder((current) => move(current, index, index - 1))}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Move ${widget.title} down`}
                    disabled={index === widgetOrder.length - 1}
                    onClick={() => setWidgetOrder((current) => move(current, index, index + 1))}
                  >
                    <ArrowDown />
                  </Button>
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                const defaults = WIDGETS.map((widget) => widget.id);
                saveWidgets(defaults);
              }}
            >
              Restore defaults
            </Button>
            <Button variant="outline" onClick={() => setSettingsOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                saveWidgets(widgetOrder);
                setSettingsOpen(false);
              }}
            >
              Save layout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
  tone = "default",
  onClick,
}: {
  label: string;
  value: string;
  detail: string;
  tone?: "default" | "warning";
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="min-w-0 rounded-lg border bg-card p-4 text-left shadow-card transition-colors hover:border-primary/40"
    >
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={`mt-2 text-2xl font-semibold tracking-tight ${tone === "warning" ? "text-warning-foreground" : ""}`}
      >
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
    </button>
  );
}

function DeliveryWidget({
  rows,
  overdueCount,
  onOpen,
}: {
  rows: DemoRecord[];
  overdueCount: number;
  onOpen: () => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="size-4" /> Project delivery
          </CardTitle>
          <CardDescription>Upcoming and overdue deadlines</CardDescription>
        </div>
        {overdueCount > 0 && <StatusBadge label={`${overdueCount} overdue`} tone="danger" />}
      </CardHeader>
      <CardContent className="space-y-2">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No open project deadlines.</p>
        ) : (
          rows.slice(0, 5).map((row) => (
            <button
              key={row.id}
              onClick={onOpen}
              className="flex w-full items-center justify-between gap-3 rounded-md border p-3 text-left hover:bg-muted/50"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{row.title}</span>
                <span className="text-xs text-muted-foreground">
                  {row.reference} · {row.owner}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm tabular">{formatDate(row.dueDate)}</span>
                <span className="text-xs text-muted-foreground">{row.status}</span>
              </span>
            </button>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function BudgetWidget({ rows, onOpen }: { rows: DemoRecord[]; onOpen: () => void }) {
  const active = rows.filter((row) => !["Completed", "Cancelled"].includes(row.status));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Project budgets vs actual</CardTitle>
        <CardDescription>
          Purchase commitments are shown separately from actual costs
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active project budgets.</p>
        ) : (
          active.slice(0, 4).map((row) => {
            const budget = Number(row.amount || 0);
            const actual = Number(row.actualCosts || 0);
            const commitments = Number(row.purchaseCommitments || 0);
            return (
              <button
                key={row.id}
                onClick={onOpen}
                className="w-full rounded-md border p-3 text-left hover:bg-muted/50"
              >
                <span className="block truncate text-sm font-medium">{row.title}</span>
                <span className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs sm:grid-cols-4">
                  <span className="text-muted-foreground">
                    Budget{" "}
                    <b className="block text-foreground">{formatMoney(budget, row.currency)}</b>
                  </span>
                  <span className="text-muted-foreground">
                    Actual costs{" "}
                    <b className="block text-foreground">{formatMoney(actual, row.currency)}</b>
                  </span>
                  <span className="text-muted-foreground">
                    Remaining{" "}
                    <b className="block text-foreground">
                      {formatMoney(budget - actual, row.currency)}
                    </b>
                  </span>
                  <span className="text-muted-foreground">
                    Commitments{" "}
                    <b className="block text-foreground">
                      {formatMoney(commitments, row.currency)}
                    </b>
                  </span>
                </span>
              </button>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}

function FinanceWidget({
  invoices,
  receipts,
  suppliers,
  payments,
  onOpen,
}: {
  invoices: DemoRecord[];
  receipts: DemoRecord[];
  suppliers: DemoRecord[];
  payments: DemoRecord[];
  onOpen: (path: string) => void;
}) {
  const rows = [
    { label: "Customer invoices", value: sumMoney(invoices), path: "/invoices" },
    { label: "Cash received", value: sumMoney(receipts), path: "/receipts" },
    { label: "Supplier liabilities", value: sumMoney(suppliers), path: "/supplier-invoices" },
    { label: "Payments made", value: sumMoney(payments), path: "/payment-vouchers" },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Financial position</CardTitle>
        <CardDescription>UGX base currency · sample data</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-2">
        {rows.map((row) => (
          <button
            key={row.label}
            onClick={() => onOpen(row.path)}
            className="rounded-md border p-3 text-left hover:bg-muted/50"
          >
            <span className="block text-xs text-muted-foreground">{row.label}</span>
            <span className="mt-1 block text-base font-semibold tabular">{row.value}</span>
          </button>
        ))}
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
  rows: DemoRecord[];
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

function sumMoney(rows: DemoRecord[]) {
  const totalUGX = rows.reduce((sum, row) => {
    const rate = row.currency === "UGX" ? 1 : Number(row.exchangeRate || 0);
    return sum + Number(row.amount || 0) * rate;
  }, 0);
  return formatMoney(totalUGX, "UGX", 0);
}

function move<T>(items: T[], from: number, to: number) {
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}
