import { createFileRoute, notFound, useRouter, useRouterState } from "@tanstack/react-router";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Clock3,
  Copy,
  Eye,
  FileUp,
  Link2,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Check,
  UserRound,
  X,
  RotateCcw,
  Trash2,
  Undo2,
  CircleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type Column, type TableFilter } from "@/components/common/DataTable";
import { NativeSelect } from "@/components/common/FormField";
import {
  LinkedPurchaseOrderSelect,
  type LinkedPurchaseOrderOption,
} from "@/components/common/LinkedPurchaseOrderSelect";
import { ImportCsvDialog } from "@/components/common/ImportCsvDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { LineItemsDisplay, TransactionDocument } from "@/components/common/TransactionDocument";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ERP_MODULES,
  addProjectComment,
  archiveRecord,
  calculateReceiptOutstandingBalance,
  closeOverdueProjects,
  deleteRecord,
  generateNextReference,
  getRecords,
  isValidReferenceFormat,
  getProjectComments,
  flushDemoWrites,
  getDefaultCurrency,
  getDefaultQuotationVatRate,
  retryDemoPersistence,
  saveRecord,
  useProjectComments,
  useRecords,
  getExchangeRateToUGX,
  type ErpField,
  type ErpModule,
  type ErpRecord,
  type ProjectCommentRecordLink,
  type ProjectUpdate,
} from "@/lib/record-store";
import { formatDate, formatDateTime, formatMoney, todayEAT } from "@/lib/format";
import {
  calculateQuotationCosting,
  DEFAULT_QUOTATION_COSTING,
  type QuotationCostingResult,
} from "@/lib/quotation-costing";
import { useCurrentUser } from "@/lib/session";
import {
  createTransactionDocument,
  TRANSACTION_DOCUMENT_MODULES,
  type TransactionDocumentModel,
} from "@/lib/transaction-documents";

export const Route = createFileRoute("/$module")({
  ssr: false,
  component: ModuleRoute,
  notFoundComponent: () => (
    <div className="p-8 text-center text-muted-foreground">This module is not available.</div>
  ),
});
const IMPORTABLE_MODULES = new Set([
  "projects",
  "issues",
  "customers",
  "suppliers",
  "quotations",
  "customer-orders",
  "invoices",
  "receipts",
  "credit-notes",
  "supplier-invoices",
  "lpos",
  "payment-vouchers",
  "refunds",
  "deliveries",
  "documents",
  "users",
]);
const PAGE_DETAIL_MODULES = new Set([
  "quotations",
  "customer-orders",
  "invoices",
  "receipts",
  "lpos",
  "payment-vouchers",
  "deliveries",
  "documents",
]);
const PROJECT_LINKED_DETAIL_MODULES = new Set([
  ...PAGE_DETAIL_MODULES,
  "issues",
  "supplier-invoices",
  "credit-notes",
  "refunds",
]);
const SETTINGS_RATE_MODULES = new Set(["quotations", "invoices", "lpos"]);
const CUSTOMER_DOCUMENT_MODULES = new Set([
  "quotations",
  "customer-orders",
  "invoices",
  "receipts",
  "credit-notes",
  "refunds",
  "deliveries",
]);

function customerRecipientValues(customer?: ErpRecord) {
  const location = String(customer?.["location"] || customer?.["description"] || "")
    .split("·")[0]
    ?.trim();
  return {
    recipientLocation: location || "",
    recipientContact: String(customer?.counterparty || ""),
    recipientEmail: String(customer?.owner || ""),
  };
}

function toPurchaseOrderOptions(orders: ErpRecord[]) {
  return orders.map((order) => ({
    reference: order.reference,
    title: order.title,
    orderType: String(order["orderType"] || "LPO"),
  }));
}

function dateRangeMatches(value: string, range: string) {
  const date = new Date(`${value}T00:00:00`);
  if (!value || Number.isNaN(date.getTime())) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const thisYear = new Date(today.getFullYear(), 0, 1);
  const lastYear = new Date(today.getFullYear() - 1, 0, 1);
  const nextYear = new Date(today.getFullYear(), 0, 1);

  switch (range) {
    case "last-30-days": {
      const start = new Date(today);
      start.setDate(start.getDate() - 29);
      return date >= start && date <= today;
    }
    case "this-month":
      return date >= thisMonth && date <= today;
    case "this-year":
      return date >= thisYear && date <= today;
    case "last-year":
      return date >= lastYear && date < nextYear;
    default:
      return false;
  }
}

const DATE_RANGE_OPTIONS = [
  { value: "last-30-days", label: "Last 30 days" },
  { value: "this-month", label: "This month" },
  { value: "this-year", label: "This year" },
  { value: "last-year", label: "Last year" },
];

function ModuleRoute() {
  const { module: moduleKey } = Route.useParams();
  const module = ERP_MODULES.find((item) => item.key === moduleKey);
  if (!module) throw notFound();
  return (
    <AppShell>
      <ModulePage module={module} />
    </AppShell>
  );
}

function ModulePage({ module }: { module: ErpModule }) {
  const router = useRouter();
  const searchStr = useRouterState({ select: (state) => state.location.searchStr });
  const records = useRecords(module.key);
  useEffect(() => {
    if (module.key !== "projects") return;
    closeOverdueProjects(todayEAT());
    const timer = window.setInterval(() => closeOverdueProjects(todayEAT()), 60_000);
    return () => window.clearInterval(timer);
  }, [module.key, records]);
  const routeSearch = new URLSearchParams(searchStr);
  const selectedProjectId = module.key === "projects" ? routeSearch.get("project") : null;
  const selectedProject = selectedProjectId
    ? records.find((record) => record.id === selectedProjectId)
    : undefined;
  const selectedRecordId = PROJECT_LINKED_DETAIL_MODULES.has(module.key)
    ? routeSearch.get("record")
    : null;
  const selectedRecord = selectedRecordId
    ? records.find((record) => record.id === selectedRecordId)
    : undefined;
  const returnToProjectId = routeSearch.get("fromProject");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<ErpRecord | null>(null);
  const [editingStep, setEditingStep] = useState(0);
  const [creating, setCreating] = useState(false);
  const [details, setDetails] = useState<ErpRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ErpRecord | null>(null);
  const [archiveMode, setArchiveMode] = useState<"archive" | "restore">("archive");
  const [archiveReason, setArchiveReason] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ErpRecord | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const visibleRecords = records.filter((row) => row.archived === showArchived);
  const filters: TableFilter<ErpRecord>[] = [
    ...(module.action === "audit" || !module.statuses.length
      ? []
      : [
          {
            id: "status",
            label: "Status",
            options: module.statuses.map((status) => ({ value: status, label: status })),
            predicate: (row: ErpRecord, value: string) => row.status === value,
          },
        ]),
    {
      id: "date",
      label: "Date",
      options: DATE_RANGE_OPTIONS,
      predicate: (row, value) => dateRangeMatches(String(row.date ?? ""), value),
    },
    ...(visibleRecords.some((row) => Boolean(row.dueDate))
      ? [
          {
            id: "dueDate",
            label: "Due date",
            options: DATE_RANGE_OPTIONS,
            predicate: (row: ErpRecord, value: string) =>
              dateRangeMatches(String(row.dueDate ?? ""), value),
          },
        ]
      : []),
  ];
  if (module.key !== "customers" && module.key !== "suppliers" && module.key !== "users") {
    const categories = [...new Set(visibleRecords.map((row) => row.category).filter(Boolean))];
    if (categories.length) {
      filters.push({
        id: "category",
        label: module.action === "audit" ? "Action" : "Type",
        options: categories.map((category) => ({ value: category, label: category })),
        predicate: (row, value) => row.category === value,
      });
    }
  }

  const columns = useMemo<Column<ErpRecord>[]>(
    () =>
      module.columns.map(({ key, label }, index) => ({
        id: String(key),
        header: label,
        cell: (row) =>
          module.key === "projects" && key === "status" && row.status === "Closed" ? (
            <StatusBadge label="Closed" tone="danger" />
          ) : (
            renderCell(row, key)
          ),
        sortValue: (row) => sortableValue(row[key] ?? ""),
        csv: (row) => csvValue(row, key),
        ...(key === "reference" ? { className: "whitespace-nowrap" } : {}),
        hideOnMobile: module.columns.length > 4 && index > 2,
      })),
    [module],
  );

  const searchText = (row: ErpRecord) =>
    [
      row.reference,
      row.title,
      row.counterparty,
      row.project,
      row.owner,
      row.description,
      row.category,
    ]
      .filter(Boolean)
      .join(" ");
  const transactionDocument =
    details && TRANSACTION_DOCUMENT_MODULES.has(module.key)
      ? createTransactionDocument(module.key, details, {
          settings: getRecords("settings"),
          users: getRecords("users"),
          customers: getRecords("customers"),
        })
      : null;

  const startCreate = () => {
    setEditing(null);
    setEditingStep(0);
    setCreating(true);
  };

  const openRecord = (row: ErpRecord) => {
    if (module.key === "projects") {
      router.history.push(`/projects?project=${encodeURIComponent(row.id)}`);
      return;
    }
    if (PAGE_DETAIL_MODULES.has(module.key)) {
      router.history.push(`/${module.key}?record=${encodeURIComponent(row.id)}`);
      return;
    }
    setDetails(row);
  };

  const createFromFile = (file?: File) => {
    if (!file) return;
    const extension = file.name.split(".").pop()?.toUpperCase() ?? "FILE";
    saveRecord(module.key, {
      reference: generateNextReference(module, records),
      title: file.name,
      category: file.type || extension,
      counterparty: "File metadata only",
      date: todayEAT(),
      owner: "",
      status: "Metadata only",
      description:
        "The file itself was not uploaded. Connect secure file storage before using real attachments.",
    });
    toast.info("Saved file metadata to the demo database. File content is not stored.");
    if (fileInput.current) fileInput.current.value = "";
  };

  const columnsWithActions = [
    ...columns,
    {
      id: "actions",
      header: "",
      cell: (row: ErpRecord) => {
        const commentCount =
          module.key === "projects" && !row.archived ? getProjectComments(row.id).length : 0;
        return (
          <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
            {module.key === "projects" && !row.archived && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 px-2 text-xs"
                aria-label={`Comment on ${row.title}`}
                onClick={() => {
                  router.history.push(`/projects?project=${encodeURIComponent(row.id)}&comment=1`);
                }}
              >
                <MessageCircle />
                <span>Comment</span>
                {commentCount > 0 && (
                  <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] text-primary">
                    {commentCount}
                  </span>
                )}
              </Button>
            )}
            {module.action === "notification" ? (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`View ${row.title}`}
                  onClick={() => openRecord(row)}
                >
                  <Eye />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    saveRecord(
                      module.key,
                      { isRead: !row.isRead, status: row.isRead ? "Unread" : "Read" },
                      row.id,
                    )
                  }
                >
                  Mark {row.isRead ? "unread" : "read"}
                </Button>
              </>
            ) : module.action === "audit" || module.action === "report" ? (
              <Button
                size="icon"
                variant="ghost"
                aria-label={`View ${row.title}`}
                onClick={() => openRecord(row)}
              >
                <Eye />
              </Button>
            ) : (
              <>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`View ${row.reference}`}
                  onClick={() => openRecord(row)}
                >
                  <Eye />
                </Button>
                {showArchived ? (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Restore ${row.reference}`}
                    onClick={() => {
                      setArchiveTarget(row);
                      setArchiveMode("restore");
                      setArchiveReason("");
                    }}
                  >
                    <Undo2 />
                  </Button>
                ) : (
                  <>
                    {module.key === "projects" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Duplicate ${row.reference}`}
                        onClick={() => duplicateProject(row)}
                      >
                        <Copy />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>
                      Edit
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Archive ${row.reference}`}
                      onClick={() => {
                        setArchiveTarget(row);
                        setArchiveMode("archive");
                        setArchiveReason("");
                      }}
                    >
                      <Archive />
                    </Button>
                  </>
                )}
              </>
            )}
            {module.key === "quotations" && (
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Delete ${row.reference}`}
                title="Delete quotation permanently"
                onClick={() => setDeleteTarget(row)}
              >
                <Trash2 />
              </Button>
            )}
          </div>
        );
      },
      className:
        module.key === "projects" ? "w-32 sm:w-40" : module.key === "quotations" ? "w-48" : "w-40",
    } satisfies Column<ErpRecord>,
  ];

  function duplicateProject(row: ErpRecord) {
    saveRecord(module.key, {
      reference: generateNextReference(module, records),
      title: `Copy of ${row.title}`,
      project: `Copy of ${row.title}`,
      counterparty: row.counterparty,
      date: todayEAT(),
      dueDate: row.dueDate,
      amount: row.amount,
      currency: row.currency,
      status: "Planning",
      owner: row.owner,
      category: row.category,
      description: row.description,
    });
    toast.success(
      "Project duplicated with a new reference. Linked records and history were not copied.",
    );
  }

  function changeRecordStatus(record: ErpRecord, status: string) {
    if (!module.statuses.includes(status) || status === record.status) return undefined;

    if (
      module.key === "issues" &&
      ["Resolved", "Closed"].includes(status) &&
      !record.description.trim()
    ) {
      toast.error("Resolution notes are required before resolving or closing an issue.");
      return undefined;
    }

    if (module.key === "projects" && status === "Completed") {
      const openDeliveries = getRecords("deliveries").filter(
        (delivery) => delivery.project === record.title && delivery.status !== "Delivered",
      );
      const hasHandoverEvidence = getRecords("documents").some(
        (document) =>
          document.counterparty.includes(record.title) &&
          /handover/i.test(`${document.title} ${document.category}`),
      );
      if (openDeliveries.length || !hasHandoverEvidence) {
        const checks = [
          openDeliveries.length ? `${openDeliveries.length} outstanding delivery(ies)` : "",
          !hasHandoverEvidence ? "no handover evidence" : "",
        ]
          .filter(Boolean)
          .join(", ");
        toast.error(`Resolve project completion checks before marking complete: ${checks}.`);
        return undefined;
      }
    }

    if (module.key === "projects" && status === "Cancelled") {
      const dependencies = ["invoices", "supplier-invoices", "lpos", "deliveries"]
        .flatMap((key) => getRecords(key))
        .filter(
          (linked) =>
            linked.project === record.title &&
            !["Paid", "Delivered", "Closed", "Void"].includes(linked.status),
        );
      if (dependencies.length) {
        toast.error(
          `${dependencies.length} linked financial or delivery record(s) must be resolved before cancellation.`,
        );
        return undefined;
      }
    }

    const values: Partial<ErpRecord> = { status };
    if (module.key === "projects") {
      const update: ProjectUpdate = {
        id: globalThis.crypto?.randomUUID?.() ?? `project-update-${Date.now()}`,
        type: "Progress",
        status,
        text: `Status changed to ${status}.`,
        createdAt: new Date().toISOString(),
      };
      values["scopeProgress"] = JSON.stringify([...readProjectUpdates(record), update]);
    }
    const updated = saveRecord(module.key, values, record.id);
    toast.success(`Status changed to ${status}.`);
    return updated;
  }

  function archive() {
    if (!archiveTarget) return;
    if (!archiveReason.trim()) {
      toast.error("Enter a reason before archiving this record.");
      return;
    }
    archiveRecord(module.key, archiveTarget.id, archiveMode === "archive", archiveReason.trim());
    toast.success(
      archiveMode === "archive"
        ? "Record archived in the demo database."
        : "Record restored in the demo database.",
    );
    setArchiveTarget(null);
  }

  function deleteQuotation() {
    if (!deleteTarget) return;
    const linkedInvoices = getRecords("invoices").filter(
      (invoice) => invoice["quotation"] === deleteTarget.reference,
    );
    const linkedProjects = getRecords("projects").filter(
      (project) => project["quotation"] === deleteTarget.reference,
    );
    if (linkedInvoices.length || linkedProjects.length) {
      toast.error(
        `Cannot delete this quotation while it is linked to ${linkedInvoices.length + linkedProjects.length} invoice or project record(s).`,
      );
      return;
    }
    if (!deleteRecord("quotations", deleteTarget.id)) {
      toast.error("This quotation was already deleted.");
      setDeleteTarget(null);
      return;
    }
    toast.success("Quotation permanently deleted from the demo database.");
    setDeleteTarget(null);
  }

  if (module.key === "projects" && selectedProjectId) {
    return (
      <ProjectDetailPage
        module={module}
        project={selectedProject}
        focusComment={new URLSearchParams(searchStr).get("comment") === "1"}
        onBack={() => router.history.push("/projects")}
        onEdit={(project) => {
          setEditing(project);
          router.history.push("/projects");
        }}
        onStatusChange={changeRecordStatus}
        onSaveField={(values) => {
          if (!selectedProject) return;
          if (typeof values.status === "string") {
            changeRecordStatus(selectedProject, values.status);
            return;
          }
          saveRecord("projects", values, selectedProject.id);
          toast.success("Project details updated.");
        }}
        onOpenLinked={(key, recordId) => {
          const detailQuery = PROJECT_LINKED_DETAIL_MODULES.has(key)
            ? `?record=${encodeURIComponent(recordId)}&fromProject=${encodeURIComponent(selectedProjectId)}`
            : "";
          router.history.push(`/${key}${detailQuery}`);
        }}
      />
    );
  }

  if (selectedRecordId && PROJECT_LINKED_DETAIL_MODULES.has(module.key)) {
    return (
      <RecordDetailPage
        module={module}
        record={selectedRecord}
        fromProjectId={returnToProjectId}
        onBack={() =>
          router.history.push(
            returnToProjectId
              ? `/projects?project=${encodeURIComponent(returnToProjectId)}`
              : `/${module.key}`,
          )
        }
        onEdit={(record, initialStep = 0) => {
          setEditing(record);
          setEditingStep(initialStep);
          router.history.push(`/${module.key}`);
        }}
        onDelete={(record) => {
          setDeleteTarget(record);
          router.history.push(`/${module.key}`);
        }}
        onStatusChange={changeRecordStatus}
        onSaveField={(values) => {
          if (!selectedRecord) return;
          saveRecord(module.key, values, selectedRecord.id);
          toast.success("Details updated.");
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        crumbs={[{ label: "Dashboard", to: "/dashboard" }, { label: module.title }]}
        title={module.title}
        description={module.description}
        actions={
          <div className="flex flex-wrap gap-2">
            {IMPORTABLE_MODULES.has(module.key) && (
              <ImportCsvDialog
                module={module}
                records={records}
                onImport={(rows) => rows.forEach((row) => saveRecord(module.key, row))}
              />
            )}
            {module.action === "document" && (
              <>
                <input
                  ref={fileInput}
                  type="file"
                  className="sr-only"
                  aria-label="Select a document file"
                  onChange={(event) => createFromFile(event.target.files?.[0])}
                />
                <Button variant="outline" onClick={() => fileInput.current?.click()}>
                  <FileUp /> Add file metadata
                </Button>
              </>
            )}
            <Button
              variant={showArchived ? "outline" : "ghost"}
              onClick={() => setShowArchived((value) => !value)}
            >
              {showArchived ? <RotateCcw /> : <Archive />}
              {showArchived ? "Active records" : "Archived"}
            </Button>
            {module.action !== "audit" &&
              module.action !== "notification" &&
              module.action !== "report" && (
                <Button onClick={startCreate}>
                  <Plus /> New record
                </Button>
              )}
          </div>
        }
      />

      {module.action === "document" && (
        <p className="rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning-foreground">
          The demo database stores document metadata only. File content, previews, and secure
          downloads require a separate file-storage service.
        </p>
      )}
      {module.action === "report" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Summary label="Reporting currency" value="UGX" />
          <Summary label="Calendar year" value="01 Jan – 31 Dec" />
          <Summary label="Data status" value="Supabase demo database" />
        </div>
      )}

      {module.key === "settings" && !showArchived ? (
        <SettingsDashboard records={visibleRecords} />
      ) : (
        <DataTable
          rows={visibleRecords}
          columns={columnsWithActions}
          rowKey={(row) => row.id}
          searchText={searchText}
          searchPlaceholder={`Search ${module.title.toLowerCase()}…`}
          filters={filters}
          defaultSort={{
            id:
              module.action === "audit"
                ? "date"
                : module.key === "projects"
                  ? "dueDate"
                  : String(module.columns[0]?.key ?? "reference"),
            dir: module.action === "audit" ? "desc" : "asc",
          }}
          exportName={module.key}
          viewKey={`demo:${module.key}`}
          onRowClick={openRecord}
          rowClassName={(row) =>
            isOverdueRecord(row) || (module.key === "projects" && row.status === "Closed")
              ? "bg-destructive/5 hover:bg-destructive/10 [&>td:first-child]:border-l-4 [&>td:first-child]:border-l-destructive"
              : undefined
          }
          emptyTitle={showArchived ? "No archived records" : `No ${module.title.toLowerCase()} yet`}
          emptyDescription={
            showArchived ? "Archived records will appear here." : "Create a record to get started."
          }
        />
      )}

      <RecordFormDialog
        module={module}
        record={editing}
        initialStep={editingStep}
        creating={creating}
        records={records}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
            setEditingStep(0);
          }
        }}
        onSave={async (values) => {
          const saved = saveRecord(
            module.key,
            values,
            editing?.id,
            String(values["reason"] ?? "").trim() || undefined,
          );
          try {
            await flushDemoWrites();
          } catch (error) {
            if (!editing) {
              setCreating(false);
              setEditing(saved);
            }
            throw error;
          }
          toast.success(
            editing ? "Changes saved to the demo database." : "Record added to the demo database.",
          );
          setCreating(false);
          setEditing(null);
          setEditingStep(0);
        }}
      />

      <Dialog open={Boolean(details)} onOpenChange={(open) => !open && setDetails(null)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1rem)] overflow-y-auto p-4 sm:max-w-2xl sm:p-6">
          <DialogHeader>
            <DialogTitle>{details?.title ?? "Record details"}</DialogTitle>
            <DialogDescription>
              {details?.reference || module.title} · demo database record
            </DialogDescription>
          </DialogHeader>
          {details && (
            <div className="space-y-5">
              {module.statuses.length > 0 && !details.archived && (
                <RecordStatusControl
                  module={module}
                  record={details}
                  onStatusChange={(status) => {
                    const updated = changeRecordStatus(details, status);
                    if (updated) setDetails(updated);
                    return updated;
                  }}
                />
              )}
              {transactionDocument && <TransactionDocument model={transactionDocument} />}
              <DetailList
                items={module.fields.map((field) => ({
                  key: field.key,
                  label: field.label,
                  value: formatRecordField(
                    details,
                    field,
                    transactionDocument,
                    module.key === "quotations",
                  ),
                }))}
              />
              <section>
                <h3 className="mb-2 text-sm font-semibold">Record history</h3>
                <ol className="space-y-2">
                  {[...details.history].reverse().map((event, index) => (
                    <HistoryEntry
                      key={`${event.at}-${index}`}
                      action={event.action}
                      actor={event.actor}
                      at={event.at}
                      details={"details" in event ? event.details : undefined}
                      reason={"reason" in event ? event.reason : undefined}
                      moduleKey={module.key}
                    />
                  ))}
                </ol>
              </section>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetails(null)}>
              Close
            </Button>
            {details && !details.archived && (
              <Button
                onClick={() => {
                  setEditing(details);
                  setEditingStep(0);
                  setDetails(null);
                }}
              >
                Edit record
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {archiveMode === "archive" ? "Archive record" : "Restore record"}
            </DialogTitle>
            <DialogDescription>
              {archiveMode === "archive"
                ? `${archiveTarget?.reference} will leave the active register but remain restorable with its history.`
                : `${archiveTarget?.reference} will return to the active register. Its history will be preserved.`}
            </DialogDescription>
          </DialogHeader>
          <label className="space-y-1.5 text-sm font-medium">
            Reason for {archiveMode === "archive" ? "archiving" : "restoration"}{" "}
            <span className="text-primary">*</span>
            <Textarea
              value={archiveReason}
              onChange={(event) => setArchiveReason(event.target.value)}
              required
            />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setArchiveTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={archiveMode === "archive" ? "destructive" : "default"}
              onClick={archive}
            >
              {archiveMode === "archive" ? "Archive record" : "Restore record"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete quotation permanently?</DialogTitle>
            <DialogDescription>
              {deleteTarget?.reference} will be removed from the demo database and cannot be
              restored. Its deletion will remain in the audit history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={deleteQuotation}>
              <Trash2 /> Delete quotation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RecordStatusControl({
  module,
  record,
  onStatusChange,
}: {
  module: ErpModule;
  record: ErpRecord;
  onStatusChange: (status: string) => ErpRecord | undefined;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="sr-only">Change status</span>
      <NativeSelect
        aria-label="Change status"
        value={record.status}
        onChange={(event) => onStatusChange(event.target.value)}
        className="h-9 min-w-36 font-medium"
      >
        {[...new Set([record.status, ...module.statuses])].map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}

function QuotationCostingSummary({ record, onEdit }: { record: ErpRecord; onEdit: () => void }) {
  const costedItems = readEditableLineItems(String(record["lineItems"] ?? "")).filter(
    (item) => item.costing?.enabled,
  );

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Internal costing</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Cost breakdown and selling prices are internal and do not appear on the customer quote.
          </p>
        </div>
        {!record.archived && (
          <Button size="sm" onClick={onEdit}>
            Edit costing
          </Button>
        )}
      </header>
      {costedItems.length ? (
        <div className="space-y-3">
          {costedItems.map((item, index) => {
            const result = quotationCostingResult(item.costing);
            return (
              <article key={`${item.description}-${index}`} className="rounded-lg border p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-medium">{item.description || `Line item ${index + 1}`}</h3>
                    <p className="text-xs text-muted-foreground">
                      {item.supplier || "Supplier not specified"}
                      {item.modelPartNumber ? ` · ${item.modelPartNumber}` : ""}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground">Qty {item.quantity || "1"}</span>
                </div>
                {result ? (
                  <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2 xl:grid-cols-3">
                    <Summary
                      label="Cost price"
                      value={formatMoney(
                        Number(item.costing?.costPrice || item.costing?.listPrice || 0),
                        record.currency,
                      )}
                    />
                    <Summary label="Freight" value={formatMoney(result.freight, record.currency)} />
                    <Summary label="UNBS" value={formatMoney(result.unbsAmount, record.currency)} />
                    <Summary label="Duty" value={formatMoney(result.dutyAmount, record.currency)} />
                    <Summary
                      label="Financing"
                      value={formatMoney(result.financingAmount, record.currency)}
                    />
                    <Summary
                      label="Landed cost / unit"
                      value={formatMoney(result.landedCost, record.currency)}
                    />
                    <Summary
                      label={`Markup (${item.costing?.markupRate || "0"}%)`}
                      value={formatMoney(result.markupAmount, record.currency)}
                    />
                    <Summary
                      label="Unit selling price"
                      value={formatMoney(result.unitSellingPrice, record.currency)}
                    />
                    <Summary
                      label="Line selling total"
                      value={formatMoney(
                        result.unitSellingPrice * (Number(item.quantity) || 0),
                        record.currency,
                      )}
                    />
                  </dl>
                ) : (
                  <p className="text-sm text-destructive">
                    Costing inputs need correction. Use Edit costing to review this item.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No costed line items. Edit the quotation to add costing or enter prices manually.
        </p>
      )}
    </section>
  );
}

function RecordDetailPage({
  module,
  record,
  fromProjectId,
  onBack,
  onEdit,
  onDelete,
  onStatusChange,
  onSaveField,
}: {
  module: ErpModule;
  record: ErpRecord | undefined;
  fromProjectId: string | null;
  onBack: () => void;
  onEdit: (record: ErpRecord, initialStep?: number) => void;
  onDelete?: (record: ErpRecord) => void;
  onStatusChange: (record: ErpRecord, status: string) => ErpRecord | undefined;
  onSaveField: (values: Partial<ErpRecord>) => void;
}) {
  const transactionDocument =
    record && TRANSACTION_DOCUMENT_MODULES.has(module.key)
      ? createTransactionDocument(module.key, record, {
          settings: getRecords("settings"),
          users: getRecords("users"),
          customers: getRecords("customers"),
        })
      : null;
  const [detailStep, setDetailStep] = useState(0);
  useEffect(() => setDetailStep(0), [record?.id]);

  const hasLineItems = module.fields.some((field) => field.key === "lineItems");
  const taxTermKeys = ["taxRate", "vatApplicable", "termsConditions", "useDigitalSignature"];
  const detailSteps = [
    "Details",
    ...(module.key === "quotations" ? ["Costing"] : []),
    ...(hasLineItems ? ["Line items"] : []),
    ...(module.fields.some((field) => taxTermKeys.includes(field.key)) ? ["Tax & terms"] : []),
  ];
  const costingStep = module.key === "quotations" ? 1 : -1;
  const lineItemsStep = hasLineItems ? (module.key === "quotations" ? 2 : 1) : -1;
  const taxTermsStep = detailSteps.length - 1;
  const visibleFields = module.fields.filter((field) => {
    if (detailStep === costingStep) return false;
    if (detailStep === 0) return field.key !== "lineItems" && !taxTermKeys.includes(field.key);
    if (detailStep === lineItemsStep) return field.key === "lineItems";
    if (detailStep === taxTermsStep) return taxTermKeys.includes(field.key);
    return false;
  });

  return (
    <div className="space-y-5">
      <PageHeader
        crumbs={[
          { label: "Dashboard", to: "/dashboard" },
          { label: module.title, to: `/${module.key}` },
          { label: record?.reference ?? "Record details" },
        ]}
        title={record?.title ?? "Record not found"}
        description={
          record
            ? `${record.reference} · ${record.counterparty || module.title}`
            : "This record may have been removed from the local register."
        }
        meta={
          record ? (
            <>
              {module.statuses.length > 0 && <StatusBadge label={record.status} tone="neutral" />}
              {!record.archived && module.statuses.length > 0 && (
                <RecordStatusControl
                  module={module}
                  record={record}
                  onStatusChange={(status) => onStatusChange(record, status)}
                />
              )}
            </>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={onBack}>
              <ArrowLeft />
              {fromProjectId ? "Back to project" : `Back to ${module.title.toLowerCase()}`}
            </Button>
            {record && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <Clock3 />
                    Record history
                    {record.history.length > 0 && (
                      <span className="rounded-full bg-muted px-1.5 text-xs">
                        {record.history.length}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-[min(26rem,calc(100vw-2rem))] p-0">
                  <div className="border-b px-4 py-3">
                    <h2 className="text-sm font-semibold">Record history</h2>
                    <p className="text-xs text-muted-foreground">{record.reference}</p>
                  </div>
                  <ol className="max-h-[min(65vh,32rem)] space-y-2 overflow-y-auto p-3">
                    {[...record.history].reverse().map((event, index) => (
                      <HistoryEntry
                        key={`${event.at}-${index}`}
                        action={event.action}
                        actor={event.actor}
                        at={event.at}
                        details={event.details}
                        reason={event.reason}
                        moduleKey={module.key}
                      />
                    ))}
                    {!record.history.length && (
                      <li className="text-sm text-muted-foreground">No history recorded yet.</li>
                    )}
                  </ol>
                </PopoverContent>
              </Popover>
            )}
            {record && !record.archived && (
              <Button onClick={() => onEdit(record)}>Edit record</Button>
            )}
            {record && !record.archived && module.key === "quotations" && onDelete && (
              <Button variant="destructive" onClick={() => onDelete(record)}>
                <Trash2 />
                Delete quotation
              </Button>
            )}
          </div>
        }
      />
      {record && (
        <div
          className={
            transactionDocument
              ? "transaction-document-layout grid min-w-0 items-start gap-5"
              : "space-y-5"
          }
        >
          <div className="min-w-0 space-y-4">
            <nav
              aria-label={`${module.title} detail steps`}
              className="max-w-full overflow-x-auto pb-1 sm:overflow-visible"
            >
              <ol
                className="grid min-w-max gap-2 sm:min-w-0"
                style={{
                  gridTemplateColumns: `repeat(${detailSteps.length}, minmax(7rem, 1fr))`,
                }}
              >
                {detailSteps.map((step, index) => (
                  <li key={step}>
                    <button
                      type="button"
                      aria-current={detailStep === index ? "step" : undefined}
                      className={`min-w-28 rounded-lg border px-3 py-2 text-center text-xs font-medium sm:text-sm ${
                        detailStep === index
                          ? "border-primary bg-primary/10 text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                      onClick={() => setDetailStep(index)}
                    >
                      <span className="mr-1.5 font-semibold">{index + 1}.</span>
                      {step}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
            {detailStep === costingStep ? (
              <QuotationCostingSummary record={record} onEdit={() => onEdit(record, costingStep)} />
            ) : (
              <DetailList
                title={detailSteps[detailStep] ?? "Details"}
                module={module}
                record={record}
                onSaveField={onSaveField}
                items={visibleFields.map((field) => ({
                  key: field.key,
                  label: field.label,
                  value: formatRecordField(
                    record,
                    field,
                    transactionDocument,
                    module.key === "quotations",
                  ),
                  editable: !record.archived && field.type !== "signature",
                  field,
                }))}
              />
            )}
          </div>
          {transactionDocument && (
            <aside className="min-w-0 2xl:sticky 2xl:top-20">
              <TransactionDocument model={transactionDocument} />
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

function ProjectDetailPage({
  module,
  project,
  focusComment,
  onBack,
  onEdit,
  onStatusChange,
  onSaveField,
  onOpenLinked,
}: {
  module: ErpModule;
  project: ErpRecord | undefined;
  focusComment: boolean;
  onBack: () => void;
  onEdit: (project: ErpRecord) => void;
  onStatusChange: (record: ErpRecord, status: string) => ErpRecord | undefined;
  onSaveField: (values: Partial<ErpRecord>) => void;
  onOpenLinked: (moduleKey: string, recordId: string) => void;
}) {
  const [comment, setComment] = useState("");
  const [taggedUser, setTaggedUser] = useState("");
  const [taggedUserPopoverOpen, setTaggedUserPopoverOpen] = useState(false);
  const [taggedRecordIds, setTaggedRecordIds] = useState<string[]>([]);
  const [recordSearch, setRecordSearch] = useState("");
  const comments = useProjectComments(project?.id ?? "");
  const { data: currentUser } = useCurrentUser();
  const commentsListRef = useRef<HTMLOListElement>(null);
  const discussionAsideRef = useRef<HTMLElement>(null);
  const [discussionHeight, setDiscussionHeight] = useState<number>();
  const users = useRecords("users").filter((user) => !user.archived && user.status === "Active");
  const linkedGroups = project ? projectLinkedGroups(project) : [];
  const availableTaggedRecords = linkedGroups.flatMap((group) =>
    group.records
      .filter((record) => !record.archived)
      .map((record) => ({
        ...record,
        moduleKey: group.key,
        moduleLabel: group.label,
        tagId: `${group.key}:${record.id}`,
      })),
  );
  const filteredTaggedRecords = availableTaggedRecords.filter((record) =>
    `${record.moduleLabel} ${record.reference} ${record.title} ${record.counterparty}`
      .toLowerCase()
      .includes(recordSearch.trim().toLowerCase()),
  );
  const projectFields = ERP_MODULES.find((item) => item.key === "projects")?.fields ?? [];
  const projectUpdates = project ? readProjectUpdates(project) : [];
  const timeline = project
    ? [
        ...project.history.map((event) => ({
          action: event.action,
          actor: event.actor,
          at: event.at,
          detail: event.details,
          reason: event.reason,
          context: "",
          moduleKey: "projects",
        })),
        ...linkedGroups.flatMap((group) =>
          group.records.flatMap((record) =>
            record.history.map((event) => ({
              action: `${group.label}: ${event.action}`,
              actor: event.actor,
              at: event.at,
              detail: event.details,
              reason: event.reason,
              context: `${record.reference} · ${record.title}`,
              moduleKey: group.key,
            })),
          ),
        ),
      ].sort((a, b) => b.at.localeCompare(a.at))
    : [];

  useEffect(() => {
    const commentsList = commentsListRef.current;
    if (commentsList) commentsList.scrollTop = commentsList.scrollHeight;
  }, [comments]);

  useLayoutEffect(() => {
    const updateDiscussionHeight = () => {
      const aside = discussionAsideRef.current;
      if (!aside) return;
      const main = aside.closest("main");
      const bottomPadding = main ? Number.parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      setDiscussionHeight(
        Math.max(0, Math.floor(viewportHeight - aside.getBoundingClientRect().top - bottomPadding)),
      );
    };

    updateDiscussionHeight();
    window.addEventListener("resize", updateDiscussionHeight);
    window.visualViewport?.addEventListener("resize", updateDiscussionHeight);
    return () => {
      window.removeEventListener("resize", updateDiscussionHeight);
      window.visualViewport?.removeEventListener("resize", updateDiscussionHeight);
    };
  }, [project?.id, project?.title, project?.status]);

  const submitComment = () => {
    if (!project || !comment.trim()) return;
    const recordLinks: ProjectCommentRecordLink[] = availableTaggedRecords
      .filter((record) => taggedRecordIds.includes(record.tagId))
      .map(({ moduleKey, id }) => ({ moduleKey, recordId: id }));
    addProjectComment(project.id, comment, taggedUser || undefined, recordLinks);
    setComment("");
    setTaggedUser("");
    setTaggedRecordIds([]);
    setRecordSearch("");
    toast.success("Comment saved to the demo database.");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        crumbs={[
          { label: "Dashboard", to: "/dashboard" },
          { label: "Projects", to: "/projects" },
          { label: project?.reference ?? "Project details" },
        ]}
        title={project?.title ?? "Project not found"}
        description={
          project
            ? `${project.reference} · ${project.counterparty || "No customer linked"}`
            : "This project may have been removed from the demo database."
        }
        meta={
          project ? (
            <>
              {project.status && (
                <StatusBadge
                  label={project.status}
                  tone={project.status === "Closed" ? "danger" : "neutral"}
                />
              )}
              {!project.archived && (
                <RecordStatusControl
                  module={ERP_MODULES.find((item) => item.key === "projects")!}
                  record={project}
                  onStatusChange={(status) => onStatusChange(project, status)}
                />
              )}
            </>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={onBack}>
              <ArrowLeft /> Back to projects
            </Button>
            {project && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <Clock3 /> Record history
                    {timeline.length > 0 && (
                      <span className="rounded-full bg-muted px-1.5 text-xs">
                        {timeline.length}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-[min(26rem,calc(100vw-2rem))] p-0">
                  <div className="border-b px-4 py-3">
                    <h2 className="text-sm font-semibold">Record history</h2>
                    <p className="text-xs text-muted-foreground">
                      Project and linked record activity
                    </p>
                  </div>
                  <ol className="max-h-[min(65vh,32rem)] space-y-2 overflow-y-auto p-3">
                    {timeline.map((event, index) => (
                      <HistoryEntry
                        key={`${event.at}-${index}`}
                        action={event.action}
                        actor={event.actor}
                        at={event.at}
                        details={event.detail}
                        reason={event.reason}
                        context={event.context}
                        moduleKey={event.moduleKey}
                      />
                    ))}
                    {!timeline.length && (
                      <li className="text-sm text-muted-foreground">No history recorded yet.</li>
                    )}
                  </ol>
                </PopoverContent>
              </Popover>
            )}
            {project && !project.archived && (
              <Button onClick={() => onEdit(project)}>Edit project</Button>
            )}
          </div>
        }
      />
      {project && (
        <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(24rem,1.05fr)_minmax(0,1fr)]">
          <div className="order-2 min-w-0 space-y-5 xl:order-none xl:col-start-2 xl:row-start-1">
            <DetailList
              module={module}
              record={project}
              onSaveField={onSaveField}
              items={projectFields
                .filter((field) => field.key !== "scopeProgress")
                .map((field) => ({
                  key: field.key,
                  label: field.label,
                  value:
                    field.key === "project" &&
                    [project.title, project.reference].includes(String(project[field.key] ?? ""))
                      ? "—"
                      : field.key === "amount"
                        ? formatMoney(Number(project[field.key] || 0), project.currency || "UGX")
                        : field.key === "date" || field.key === "dueDate"
                          ? formatDate(String(project[field.key] || ""))
                          : String(project[field.key] ?? "—") || "—",
                  editable: !project.archived && field.type !== "signature",
                  field,
                }))}
            />
            {projectUpdates.length > 0 && (
              <section className="rounded-lg border bg-card p-4">
                <h2 className="mb-3 text-sm font-semibold">Scope and progress history</h2>
                <ol className="space-y-3">
                  {projectUpdates.map((update) => (
                    <li key={update.id} className="rounded-md border bg-background p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{update.type}</span>
                        <span className="flex items-center gap-2">
                          {update.type === "Progress" && (
                            <StatusBadge label={update.status} tone="neutral" />
                          )}
                          <time
                            className="text-xs text-muted-foreground"
                            dateTime={update.createdAt}
                          >
                            {formatDate(update.createdAt)}
                          </time>
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                        {update.text}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            <section className="rounded-lg border bg-card p-4">
              <h2 className="mb-3 text-sm font-semibold">Linked records</h2>
              <div className="grid min-w-0 gap-x-6 sm:grid-cols-2">
                {linkedGroups.map((group) => (
                  <div key={group.key} className="min-w-0 border-t py-2">
                    <p className="mb-1 break-words text-xs font-medium text-muted-foreground">
                      {group.label}
                    </p>
                    {group.records.length ? (
                      group.records.map((linked) => (
                        <button
                          key={linked.id}
                          className="flex w-full min-w-0 items-center justify-between gap-3 py-1 text-left text-sm hover:text-primary"
                          onClick={() => onOpenLinked(group.key, linked.id)}
                        >
                          <span className="min-w-0 truncate">
                            {linked.reference} · {linked.title}
                          </span>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {linked.status}
                          </span>
                        </button>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">No linked records.</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
          <aside
            ref={discussionAsideRef}
            className="order-1 min-w-0 xl:order-none xl:sticky xl:top-20 xl:col-start-1 xl:row-start-1"
          >
            <section
              className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card shadow-card"
              style={{
                height: discussionHeight ? `${discussionHeight}px` : "calc(100dvh - 18rem)",
              }}
            >
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-muted/20 px-5 py-4">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <MessageCircle className="size-5" />
                    </span>
                    Project discussion
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Updates and linked records for this project.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    {comments.length} {comments.length === 1 ? "update" : "updates"}
                  </span>
                  <StatusBadge label={project.status} tone="neutral" />
                </div>
              </div>
              <div className="flex min-h-0 flex-1 flex-col">
                <ol
                  ref={commentsListRef}
                  aria-label="Project discussion messages"
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4"
                >
                  {comments.map((item) => (
                    <li
                      key={item.id}
                      className={`flex ${item.actor === currentUser?.profile.full_name ? "justify-end" : "justify-start"}`}
                    >
                      <article
                        className={`max-w-[92%] rounded-2xl border px-3.5 py-3 shadow-sm ${
                          item.actor === currentUser?.profile.full_name
                            ? "rounded-tr-sm border-primary/20 bg-primary-soft/70"
                            : "rounded-tl-sm bg-background"
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                          <span className="text-xs font-semibold">
                            {item.actor === currentUser?.profile.full_name ? "You" : item.actor}
                          </span>
                          <time
                            className="text-[11px] text-muted-foreground"
                            dateTime={item.createdAt}
                          >
                            {formatDateTime(item.createdAt)}
                          </time>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <span className="text-[11px] text-muted-foreground">At {item.stage}</span>
                          {item.taggedUser && (
                            <span className="inline-flex items-center rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-medium text-primary">
                              To {item.taggedUser}
                            </span>
                          )}
                        </div>
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {item.body}
                        </p>
                        {!!item.linkedRecords?.length && (
                          <div className="mt-3 border-t border-border/70 pt-2.5">
                            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                              Related records
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {item.linkedRecords.map((record) => (
                                <button
                                  key={`${record.moduleKey}:${record.recordId}`}
                                  type="button"
                                  className="inline-flex max-w-full items-center rounded-md border bg-card px-2.5 py-1.5 text-left text-xs transition-colors hover:border-primary/50 hover:bg-primary-soft/50 hover:text-primary"
                                  onClick={() => onOpenLinked(record.moduleKey, record.recordId)}
                                >
                                  <span className="truncate">
                                    <span className="font-medium">{record.moduleLabel}</span>
                                    <span className="text-muted-foreground">
                                      {" "}
                                      · {record.reference} · {record.title}
                                    </span>
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </article>
                    </li>
                  ))}
                  {!comments.length && (
                    <li className="rounded-lg border border-dashed px-4 py-8 text-center">
                      <MessageCircle className="mx-auto size-7 text-muted-foreground/60" />
                      <p className="mt-2 text-sm font-medium">No discussion yet</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Start a project update or share a related record.
                      </p>
                    </li>
                  )}
                </ol>
                {!project.archived && (
                  <div className="shrink-0 space-y-4 border-t bg-muted/20 p-4">
                    <div>
                      <h3 className="text-sm font-semibold">Add an update</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Mention a teammate or attach related project records.
                      </p>
                    </div>
                    <div className="flex min-w-0 items-center gap-2">
                      <Textarea
                        autoFocus={focusComment}
                        aria-label="Project comment"
                        placeholder="Share a project update…"
                        value={comment}
                        rows={1}
                        className="min-h-10 min-w-0 flex-1 resize-none py-2.5 text-sm"
                        onChange={(event) => setComment(event.target.value)}
                        onKeyDown={(event) => {
                          if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                            event.preventDefault();
                            submitComment();
                          }
                        }}
                      />
                      <Popover open={taggedUserPopoverOpen} onOpenChange={setTaggedUserPopoverOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={
                              taggedUser ? `Tagged teammate: ${taggedUser}` : "Tag a teammate"
                            }
                            title={taggedUser ? `Tagged teammate: ${taggedUser}` : "Tag a teammate"}
                            className="h-10 max-w-36 shrink-0 px-2 text-xs sm:px-3 sm:text-sm"
                          >
                            <UserRound />
                            <span className="max-w-20 truncate sm:max-w-28">
                              {taggedUser || (
                                <>
                                  <span className="sm:hidden">Tag</span>
                                  <span className="hidden sm:inline">Tag teammate</span>
                                </>
                              )}
                            </span>
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent
                          side="top"
                          align="end"
                          sideOffset={8}
                          className="w-[min(18rem,calc(100vw-2rem))] p-2"
                        >
                          <p className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Tag a teammate
                          </p>
                          <div className="max-h-56 space-y-1 overflow-y-auto">
                            <Button
                              type="button"
                              variant={taggedUser ? "ghost" : "secondary"}
                              className="h-9 w-full justify-between px-2 text-sm"
                              onClick={() => {
                                setTaggedUser("");
                                setTaggedUserPopoverOpen(false);
                              }}
                            >
                              No teammate tagged
                              {!taggedUser && <Check className="size-4" />}
                            </Button>
                            {users.map((user) => (
                              <Button
                                key={user.id}
                                type="button"
                                variant={taggedUser === user.title ? "secondary" : "ghost"}
                                className="h-9 w-full justify-between px-2 text-sm"
                                onClick={() => {
                                  setTaggedUser(user.title);
                                  setTaggedUserPopoverOpen(false);
                                }}
                              >
                                <span className="truncate">{user.title}</span>
                                {taggedUser === user.title && <Check className="size-4" />}
                              </Button>
                            ))}
                          </div>
                        </PopoverContent>
                      </Popover>
                      {availableTaggedRecords.length > 0 && (
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              aria-label={
                                taggedRecordIds.length
                                  ? `${taggedRecordIds.length} related records selected`
                                  : "Related records"
                              }
                              className="h-10 shrink-0 px-2 text-xs sm:px-3 sm:text-sm"
                            >
                              <Link2 />
                              <span className="sm:hidden">Records</span>
                              <span className="hidden sm:inline">Related records</span>
                              {taggedRecordIds.length > 0 && (
                                <span className="rounded-full bg-muted px-1.5 text-xs">
                                  {taggedRecordIds.length}
                                </span>
                              )}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent
                            side="top"
                            align="start"
                            sideOffset={8}
                            className="w-[min(28rem,calc(100vw-2rem))] p-0"
                          >
                            <div className="border-b px-3 py-3">
                              <h4 className="text-sm font-semibold">Select related records</h4>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                Choose an active record related to this project.
                              </p>
                              <div className="relative mt-3">
                                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                  aria-label="Search related records"
                                  placeholder="Search records…"
                                  value={recordSearch}
                                  onChange={(event) => setRecordSearch(event.target.value)}
                                  className="pl-9"
                                />
                              </div>
                            </div>
                            <div className="max-h-64 space-y-3 overflow-y-auto p-2">
                              {linkedGroups.map((group) => {
                                const records = filteredTaggedRecords.filter(
                                  (record) => record.moduleKey === group.key,
                                );
                                if (!records.length) return null;
                                return (
                                  <section key={group.key}>
                                    <h5 className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                      {group.label}
                                    </h5>
                                    <div className="space-y-0.5">
                                      {records.map((record) => (
                                        <label
                                          key={record.tagId}
                                          className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-2 text-xs transition-colors hover:bg-muted/50"
                                        >
                                          <input
                                            type="checkbox"
                                            checked={taggedRecordIds.includes(record.tagId)}
                                            onChange={(event) =>
                                              setTaggedRecordIds((current) =>
                                                event.target.checked
                                                  ? [...current, record.tagId]
                                                  : current.filter((id) => id !== record.tagId),
                                              )
                                            }
                                            className="mt-0.5 size-4 accent-primary"
                                          />
                                          <span className="min-w-0">
                                            <span className="block font-medium">
                                              {record.reference}
                                            </span>
                                            <span className="mt-0.5 block break-words text-muted-foreground">
                                              {record.title}
                                              {record.counterparty
                                                ? ` · ${record.counterparty}`
                                                : ""}
                                            </span>
                                          </span>
                                        </label>
                                      ))}
                                    </div>
                                  </section>
                                );
                              })}
                              {!filteredTaggedRecords.length && (
                                <p className="px-2 py-5 text-center text-sm text-muted-foreground">
                                  No records match your search.
                                </p>
                              )}
                            </div>
                            <div className="flex items-center justify-between border-t px-3 py-2">
                              <span className="text-xs text-muted-foreground">
                                {taggedRecordIds.length} selected
                              </span>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setTaggedRecordIds([])}
                                disabled={!taggedRecordIds.length}
                              >
                                Clear
                              </Button>
                            </div>
                          </PopoverContent>
                        </Popover>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                      <span className="text-xs text-muted-foreground">
                        Tip: Ctrl + Enter to post
                      </span>
                      <Button onClick={submitComment} disabled={!comment.trim()}>
                        <MessageCircle /> Post update
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}

const SETTING_GROUPS = [
  {
    title: "Company profile",
    description: "Business identity and contact information printed on company documents.",
    categories: ["Company profile"],
  },
  {
    title: "Finance & localization",
    description: "Currencies, exchange rates, tax defaults and regional display preferences.",
    categories: ["Finance", "Localization"],
  },
  {
    title: "Document numbering",
    description: "Reference formats used when creating records across the system.",
    categories: ["Numbering"],
  },
  {
    title: "Workflow & operations",
    description: "Project, notification, and security defaults.",
    categories: ["Projects", "Notifications", "Security"],
  },
];

function SettingsDashboard({ records }: { records: ErpRecord[] }) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [failedGroups, setFailedGroups] = useState<string[]>([]);
  const [savingGroup, setSavingGroup] = useState<string | null>(null);
  const persistedDrafts = useRef<Record<string, string>>({});

  useEffect(() => {
    setDrafts((current) => {
      const next = { ...current };
      records.forEach((record) => {
        const previousPersistedValue = persistedDrafts.current[record.id];
        if (!(record.id in next) || previousPersistedValue === current[record.id]) {
          next[record.id] = record.description;
        }
      });
      return next;
    });
    persistedDrafts.current = Object.fromEntries(
      records.map((record) => [record.id, record.description]),
    );
  }, [records]);

  const saveGroup = async (groupTitle: string, groupRecords: ErpRecord[]) => {
    const invalidFormat = groupRecords.find(
      (record) =>
        record.title.startsWith("Reference format · ") &&
        !isValidReferenceFormat(drafts[record.id] ?? record.description),
    );
    if (invalidFormat) {
      toast.error(
        `${invalidFormat.title.replace("Reference format · ", "")} format must contain {PREFIX}, {YYYY}, and {SEQ} exactly once.`,
      );
      return;
    }
    setSavingGroup(groupTitle);
    try {
      const savedValues = Object.fromEntries(
        groupRecords.map((record) => [record.id, drafts[record.id] ?? record.description]),
      );
      const changedRecords = groupRecords.filter(
        (record) => savedValues[record.id] !== record.description,
      );
      changedRecords.forEach((record) => {
        saveRecord("settings", { description: savedValues[record.id] }, record.id);
      });
      if (changedRecords.length) {
        await flushDemoWrites();
      } else {
        await retryDemoPersistence();
      }
      persistedDrafts.current = { ...persistedDrafts.current, ...savedValues };
      setFailedGroups((current) => current.filter((title) => title !== groupTitle));
      toast.success("Settings saved to the demo database.");
    } catch (error) {
      setFailedGroups((current) =>
        current.includes(groupTitle) ? current : [...current, groupTitle],
      );
      toast.error("Settings could not be saved to Supabase.", {
        description: error instanceof Error ? error.message : "The Supabase save failed.",
      });
    } finally {
      setSavingGroup(null);
    }
  };

  return (
    <div className="space-y-5">
      {SETTING_GROUPS.map((group) => {
        const groupRecords = records.filter((record) => group.categories.includes(record.category));
        if (!groupRecords.length) return null;
        const hasChanges =
          failedGroups.includes(group.title) ||
          groupRecords.some((record) => drafts[record.id] !== record.description);
        return (
          <section key={group.title} className="rounded-xl border bg-card p-5 shadow-card">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">{group.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={!hasChanges || savingGroup !== null}
                onClick={() => void saveGroup(group.title, groupRecords)}
              >
                {savingGroup === group.title ? "Saving…" : "Save changes"}
              </Button>
            </div>
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {groupRecords.map((record) => {
                const label = record.title.startsWith("Reference format · ")
                  ? record.title.replace("Reference format · ", "").replaceAll("-", " ")
                  : record.title;
                return (
                  <label key={record.id} className="min-w-0 space-y-1.5 text-sm font-medium">
                    <span className="block capitalize">{label}</span>
                    <Input
                      value={drafts[record.id] ?? ""}
                      onChange={(event) =>
                        setDrafts((current) => ({ ...current, [record.id]: event.target.value }))
                      }
                    />
                    {record.owner && (
                      <span className="block text-xs font-normal text-muted-foreground">
                        {record.owner}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function RecordFormDialog({
  module,
  record,
  initialStep,
  creating,
  records,
  onOpenChange,
  onSave,
}: {
  module: ErpModule;
  record: ErpRecord | null;
  initialStep: number;
  creating: boolean;
  records: ErpRecord[];
  onOpenChange: (open: boolean) => void;
  onSave: (values: Partial<ErpRecord>) => void | Promise<void>;
}) {
  const open = creating || Boolean(record);
  const projects = useRecords("projects").filter((project) => !project.archived);
  const purchaseOrders = useRecords("lpos").filter((order) => !order.archived);
  const customers = useRecords("customers").filter((customer) => !customer.archived);
  const invoiceRecords = useRecords("invoices");
  const invoices = useMemo(
    () => invoiceRecords.filter((invoice) => !invoice.archived),
    [invoiceRecords],
  );
  const sourceQuotations = useRecords("quotations").filter((quotation) => !quotation.archived);
  const users = useRecords("users").filter((user) => !user.archived && user.status === "Active");
  const settings = useRecords("settings");
  const [values, setValues] = useState<Partial<ErpRecord>>({});
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [formStep, setFormStep] = useState(0);
  const initializedFormKey = useRef<string | null>(null);
  const documentWizard = TRANSACTION_DOCUMENT_MODULES.has(module.key);
  const quotationWizard = module.key === "quotations";
  const hasDocumentLineItems = module.fields.some((field) => field.key === "lineItems");
  const hasTaxTermsStep = module.fields.some((field) =>
    ["taxRate", "vatApplicable", "termsConditions", "useDigitalSignature"].includes(field.key),
  );
  const documentSteps = [
    "Details",
    ...(quotationWizard ? ["Costing"] : []),
    ...(hasDocumentLineItems ? ["Line items"] : []),
    ...(hasTaxTermsStep ? ["Tax & terms"] : []),
  ];
  const costingStep = quotationWizard ? 1 : -1;
  const lineItemsStep = hasDocumentLineItems ? (quotationWizard ? 2 : 1) : -1;
  const customerProjectModules = new Set([
    "projects",
    "quotations",
    "customer-orders",
    "invoices",
    "receipts",
    "lpos",
    "payment-vouchers",
    "deliveries",
    "credit-notes",
    "refunds",
  ]);
  const selectedProject = String(values.project ?? "");
  const selectedCustomer = String(values.counterparty ?? "");
  const selectedInvoice = String(values["invoiceAllocation"] ?? "");
  const availableProjects = projects.filter(
    (project) => module.key !== "projects" || project.id !== record?.id,
  );
  const customerOptions = [
    ...customers.map((customer) => customer.title),
    ...(selectedCustomer && !customers.some((customer) => customer.title === selectedCustomer)
      ? [selectedCustomer]
      : []),
  ];
  const projectOptions = [
    ...availableProjects.map((project) => project.title),
    ...(selectedProject && !availableProjects.some((project) => project.title === selectedProject)
      ? [selectedProject]
      : []),
  ];
  const projectOptionLabels = Object.fromEntries([
    ...availableProjects.map((project) => [
      project.title,
      `${project.reference} · ${project.title}`,
    ]),
    ...(selectedProject && !availableProjects.some((project) => project.title === selectedProject)
      ? [[selectedProject, `${selectedProject} · inactive / archived`]]
      : []),
  ]);
  const relatedInvoices = invoices;
  const invoiceOptions = [
    ...relatedInvoices.map((invoice) => invoice.reference),
    ...(selectedInvoice && !relatedInvoices.some((invoice) => invoice.reference === selectedInvoice)
      ? [selectedInvoice]
      : []),
  ];
  const invoiceOptionLabels = Object.fromEntries([
    ...relatedInvoices.map((invoice) => [
      invoice.reference,
      `${invoice.reference} · ${invoice.title} · ${invoice.counterparty || "No customer"} · ${formatMoney(Number(invoice.amount || 0), invoice.currency)}`,
    ]),
    ...(selectedInvoice && !relatedInvoices.some((invoice) => invoice.reference === selectedInvoice)
      ? [[selectedInvoice, `${selectedInvoice} · unavailable`]]
      : []),
  ]);
  const quotationOptions = [
    ...sourceQuotations.map((quotation) => quotation.reference),
    ...(module.key === "projects" &&
    values["quotation"] &&
    !sourceQuotations.some((quotation) => quotation.reference === values["quotation"])
      ? [String(values["quotation"])]
      : []),
  ];
  const quotationOptionLabels = Object.fromEntries([
    ...sourceQuotations.map((quotation) => [
      quotation.reference,
      `${quotation.reference} · ${quotation.title}`,
    ]),
    ...(module.key === "projects" &&
    values["quotation"] &&
    !sourceQuotations.some((quotation) => quotation.reference === values["quotation"])
      ? [[String(values["quotation"]), `${values["quotation"]} · unavailable`]]
      : []),
  ]);
  const responsibleUsers = [
    ...users.map((user) => user.title),
    ...(["projects", "quotations", "invoices", "payment-vouchers", "deliveries", "lpos"].includes(
      module.key,
    ) &&
    values.owner &&
    !users.some((user) => user.title === values.owner)
      ? [String(values.owner)]
      : []),
  ];
  const responsibleUserOptionLabels = Object.fromEntries([
    ...users.map((user) => [user.title, user.title]),
    ...(["projects", "quotations", "invoices", "payment-vouchers", "deliveries", "lpos"].includes(
      module.key,
    ) &&
    values.owner &&
    !users.some((user) => user.title === values.owner)
      ? [[String(values.owner), `${values.owner} · inactive / unlisted`]]
      : []),
  ]);
  useEffect(() => {
    if (!open) {
      initializedFormKey.current = null;
      setFormStep(0);
      return;
    }
    const formKey = `${module.key}:${record?.id ?? "new"}`;
    if (initializedFormKey.current === formKey) return;
    initializedFormKey.current = formKey;
    setFormStep(Math.min(initialStep, documentSteps.length - 1));

    let initial: Partial<ErpRecord> = record
      ? {
          ...record,
          ...(module.key === "projects" && [record.title, record.reference].includes(record.project)
            ? { project: "" }
            : {}),
          ...(module.key === "quotations" && !record["validityDate"] && record.dueDate
            ? { validityDate: record.dueDate }
            : {}),
        }
      : {
          reference: generateNextReference(module, records, settings),
          date: todayEAT(),
          currency: getDefaultCurrency(settings),
          taxRate: module.key === "quotations" ? getDefaultQuotationVatRate(settings) : 0,
          ...(module.key === "quotations" ? { vatApplicable: "Applicable" } : {}),
          status:
            module.key === "receipts"
              ? ""
              : module.key === "users"
                ? "Invitation pending"
                : (module.statuses[0] ?? "Draft"),
          owner: "",
        };
    if (SETTINGS_RATE_MODULES.has(module.key)) {
      initial = {
        ...initial,
        exchangeRate: getExchangeRateToUGX(String(initial.currency || "UGX"), settings) ?? "",
      };
    }
    if (module.key === "lpos") {
      initial = { ...initial, orderType: record?.["orderType"] || "LPO" };
    }
    if (["invoices", "deliveries", "quotations"].includes(module.key) && initial.project) {
      const project = projects.find((item) => item.title === initial.project);
      if (project?.["procurementReference"] && !initial["procurementReference"]) {
        initial = {
          ...initial,
          procurementReference: String(project["procurementReference"]),
        };
      }
    }
    if (module.key === "customers") {
      initial = {
        ...initial,
        location:
          initial["location"] || customerRecipientValues(record ?? undefined).recipientLocation,
      };
    }
    if (CUSTOMER_DOCUMENT_MODULES.has(module.key)) {
      const customer = customers.find((item) => item.title === initial.counterparty);
      const profile = customerRecipientValues(customer);
      initial = {
        ...initial,
        recipientLocation: initial["recipientLocation"] || profile.recipientLocation,
        recipientContact: initial["recipientContact"] || profile.recipientContact,
        recipientEmail: initial["recipientEmail"] || profile.recipientEmail,
      };
    }
    if (module.key === "projects") {
      initial = {
        ...initial,
        scopeProgress: JSON.stringify(record ? readProjectUpdates(record) : []),
      };
    }
    if (record && module.fields.some((field) => field.key === "lineItems")) {
      const existingLineItems = String(record["lineItems"] ?? "").trim();
      const parsedRows = readEditableLineItems(existingLineItems);
      initial = {
        ...initial,
        taxRate:
          record["taxRate"] !== undefined && record["taxRate"] !== ""
            ? Number(record["taxRate"])
            : inferLegacyDocumentTaxRate(existingLineItems),
      };
      const hasPricedItems = parsedRows.some(
        (item) => item.description.trim() && item.unitPrice.trim() !== "",
      );
      if (!hasPricedItems) {
        const legacyDescriptions = [
          ...parsedRows.map((item) => item.description),
          ...(module.key === "deliveries" && record["items"] ? [String(record["items"])] : []),
        ]
          .map((item) => item.trim())
          .filter((item) => item && item !== "—");
        initial = {
          ...initial,
          lineItems: JSON.stringify([
            {
              description: legacyDescriptions.join(", ") || record.title || "Transaction item",
              quantity: "1",
              unitPrice: Number(record.amount) > 0 ? String(record.amount) : "",
            },
          ]),
        };
      } else {
        initial = { ...initial, lineItems: JSON.stringify(parsedRows) };
      }
    }
    if (module.key === "invoices" && initial["lineItems"]) {
      initial = {
        ...initial,
        outstandingBalance:
          lineItemsTotal(
            readEditableLineItems(String(initial["lineItems"])),
            Number(initial["taxRate"] || 0),
          ) - Number(initial.amount || 0),
      };
    }
    if (module.key === "receipts" && initial["lineItems"]) {
      initial = {
        ...initial,
        amount: lineItemsTotal(
          readEditableLineItems(String(initial["lineItems"])),
          Number(initial["taxRate"] || 0),
        ),
        outstandingBalance: receiptOutstandingBalance(
          String(initial["invoiceAllocation"] ?? ""),
          lineItemsTotal(
            readEditableLineItems(String(initial["lineItems"])),
            Number(initial["taxRate"] || 0),
          ),
          invoices,
        ),
      };
    }
    setValues(initial);
    setFormError("");
  }, [
    open,
    record,
    module,
    records,
    customers,
    settings,
    invoices,
    projects,
    initialStep,
    documentSteps.length,
  ]);

  function advanceDocumentStep() {
    setFormError("");
    const stepFields = module.fields.filter((field) => {
      if (formStep === 0) {
        return ![
          "lineItems",
          "taxRate",
          "vatApplicable",
          "termsConditions",
          "useDigitalSignature",
        ].includes(field.key);
      }
      if (formStep === costingStep || formStep === lineItemsStep) return field.key === "lineItems";
      return ["taxRate", "vatApplicable", "termsConditions", "useDigitalSignature"].includes(
        field.key,
      );
    });
    const missing = stepFields.filter(
      (field) =>
        field.required &&
        !(formStep === costingStep && quotationWizard && field.key === "lineItems") &&
        !String(values[field.key] ?? "").trim(),
    );
    if (missing.length) {
      setFormError(
        `Complete the required fields: ${missing.map((field) => field.label).join(", ")}.`,
      );
      return;
    }
    if (
      formStep === 0 &&
      CUSTOMER_DOCUMENT_MODULES.has(module.key) &&
      stepFields.some((field) => field.key === "recipientEmail") &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values["recipientEmail"] ?? "").trim())
    ) {
      setFormError("Enter a valid customer email address.");
      return;
    }
    if (formStep === 0 && SETTINGS_RATE_MODULES.has(module.key)) {
      const currency = String(values.currency || "UGX");
      if (getExchangeRateToUGX(currency, settings) === undefined) {
        setFormError(
          `Configure the ${currency} exchange rate in System Settings before continuing.`,
        );
        return;
      }
    }
    if (quotationWizard && formStep === costingStep) {
      const invalidCostedItems = readEditableLineItems(String(values["lineItems"] ?? "")).filter(
        (item) => item.costing?.enabled && !quotationCostingResult(item.costing),
      );
      if (invalidCostedItems.length) {
        setFormError(
          "Complete each enabled costing row with a valid list or cost price and non-negative rates, or turn costing off for that row.",
        );
        return;
      }
    }
    if (formStep === lineItemsStep) {
      const items = readEditableLineItems(String(values["lineItems"] ?? ""));
      const enteredItems = items.filter(
        (item) =>
          item.type !== "heading" &&
          (item.description.trim() || item.quantity !== "1" || item.unitPrice !== ""),
      );
      if (
        !enteredItems.length ||
        enteredItems.some(
          (item) =>
            !item.description.trim() ||
            !item.quantity ||
            Number(item.quantity) <= 0 ||
            !item.unitPrice ||
            Number(item.unitPrice) < 0 ||
            !Number.isFinite(Number(item.unitPrice)),
        )
      ) {
        setFormError(
          "Add at least one complete line item. Each item needs a description, quantity, and unit price.",
        );
        return;
      }
    }
    setFormStep((step) => Math.min(step + 1, documentSteps.length - 1));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    if (documentWizard && formStep < documentSteps.length - 1) {
      advanceDocumentStep();
      return;
    }
    if (
      module.key === "settings" &&
      String(values.title ?? "").startsWith("Reference format · ") &&
      !isValidReferenceFormat(String(values.description ?? ""))
    ) {
      setFormError("Reference formats must contain {PREFIX}, {YYYY}, and {SEQ} exactly once.");
      return;
    }
    if (module.fields.some((field) => field.key === "taxRate")) {
      const taxRate = Number(values["taxRate"] || 0);
      if (!Number.isFinite(taxRate) || taxRate < 0) {
        setFormError("Document tax rate must be a valid non-negative percentage.");
        return;
      }
    }
    if (
      module.key === "customers" &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values.owner ?? "").trim())
    ) {
      setFormError("Enter a valid customer email address.");
      return;
    }
    if (
      CUSTOMER_DOCUMENT_MODULES.has(module.key) &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values["recipientEmail"] ?? "").trim())
    ) {
      setFormError("Enter a valid customer email address.");
      return;
    }
    const documentCurrency = String(values.currency || "UGX");
    const settingsRate = SETTINGS_RATE_MODULES.has(module.key)
      ? getExchangeRateToUGX(documentCurrency, settings)
      : undefined;
    if (SETTINGS_RATE_MODULES.has(module.key) && settingsRate === undefined) {
      setFormError(
        `Configure the ${documentCurrency} exchange rate in System Settings before saving this record.`,
      );
      return;
    }
    const hasLineItems = module.fields.some((field) => field.key === "lineItems");
    const editableLineItems = hasLineItems
      ? readEditableLineItems(String(values["lineItems"] ?? ""))
      : [];
    const items =
      module.key === "quotations"
        ? editableLineItems.map((item) => {
            const result = quotationCostingResult(item.costing);
            return result ? { ...item, unitPrice: String(result.unitSellingPrice) } : item;
          })
        : editableLineItems;
    if (hasLineItems) {
      const completeItems = items.filter((item) => item.type !== "heading");
      const enteredItems = completeItems.filter(
        (item) => item.description.trim() || item.quantity !== "1" || item.unitPrice !== "",
      );
      const invalidCostedItems =
        module.key === "quotations"
          ? items.filter((item) => item.costing?.enabled && !quotationCostingResult(item.costing))
          : [];
      if (invalidCostedItems.length) {
        setFormError(
          "Each costed quotation item needs a valid list or cost price and non-negative costing inputs.",
        );
        return;
      }
      if (
        !enteredItems.length ||
        enteredItems.some(
          (item) =>
            !item.description.trim() ||
            !item.quantity ||
            !item.unitPrice ||
            Number(item.quantity) <= 0 ||
            Number(item.unitPrice) < 0 ||
            !Number.isFinite(Number(item.unitPrice)),
        )
      ) {
        setFormError(
          "Add at least one complete line item. Each item needs a description, quantity, and unit price.",
        );
        return;
      }
    }
    const missing = module.fields.filter(
      (field) =>
        field.required &&
        !(
          module.key === "receipts" &&
          creating &&
          ["amount", "status", "dueDate"].includes(field.key)
        ) &&
        !String(values[field.key] ?? "").trim(),
    );
    if (missing.length) {
      setFormError(
        `Complete the required fields: ${missing.map((field) => field.label).join(", ")}.`,
      );
      return;
    }
    if (module.key === "projects" && record) {
      const changedStatus = String(values.status ?? "") !== record.status;
      const previousUpdates = readProjectUpdates(record);
      const nextUpdates = readProjectUpdates({
        ...record,
        ["scopeProgress"]: String(values["scopeProgress"] ?? "[]"),
      });
      if (
        changedStatus &&
        !nextUpdates.some(
          (update, index) =>
            index >= previousUpdates.length &&
            update.type === "Progress" &&
            update.status === String(values.status) &&
            update.text.trim(),
        )
      ) {
        setFormError("Add a progress layer for the new project status before saving.");
        return;
      }
    }
    if (
      module.key === "projects" &&
      values.status === "Completed" &&
      record?.status !== "Completed"
    ) {
      const linkedNames = [record?.title, String(values.title ?? "")].filter(
        (name): name is string => Boolean(name),
      );
      const openDeliveries = getRecords("deliveries").filter(
        (delivery) => linkedNames.includes(delivery.project) && delivery.status !== "Delivered",
      );
      const hasHandoverEvidence = getRecords("documents").some(
        (document) =>
          linkedNames.some((name) => document.counterparty.includes(name)) &&
          /handover/i.test(`${document.title} ${document.category}`),
      );
      if (openDeliveries.length || !hasHandoverEvidence) {
        const checks = [
          openDeliveries.length ? `${openDeliveries.length} outstanding delivery(ies)` : "",
          !hasHandoverEvidence ? "no handover evidence" : "",
        ]
          .filter(Boolean)
          .join(", ");
        setFormError(`Resolve project completion checks before marking complete: ${checks}.`);
        return;
      }
    }
    if (
      module.key === "projects" &&
      values.status === "Cancelled" &&
      record?.status !== "Cancelled"
    ) {
      const linkedNames = [record?.title, String(values.title ?? "")].filter(Boolean);
      const dependencies = ["invoices", "supplier-invoices", "lpos", "deliveries"]
        .flatMap((key) => getRecords(key))
        .filter(
          (linked) =>
            linkedNames.includes(linked.project) &&
            !["Paid", "Delivered", "Closed", "Void"].includes(linked.status),
        );
      if (dependencies.length) {
        setFormError(
          `${dependencies.length} linked financial or delivery record(s) must be resolved before cancellation.`,
        );
        return;
      }
    }
    if (
      module.key === "issues" &&
      ["Resolved", "Closed"].includes(String(values.status)) &&
      !String(values.description ?? "").trim()
    ) {
      setFormError("Resolution notes are required before resolving or closing an issue.");
      return;
    }
    const reference = String(values.reference ?? "").trim();
    if (
      reference &&
      records.some(
        (row) => row.reference.toLowerCase() === reference.toLowerCase() && row.id !== record?.id,
      )
    ) {
      setFormError("This reference is already in use. References must be unique.");
      return;
    }
    if (module.key === "users") {
      const email = String(values.counterparty ?? "")
        .trim()
        .toLowerCase();
      if (
        records.some(
          (row) => row.counterparty.trim().toLowerCase() === email && row.id !== record?.id,
        )
      ) {
        setFormError("This email address is already assigned to a user record.");
        return;
      }
    }
    const total =
      hasLineItems && module.key !== "invoices"
        ? lineItemsTotal(items, Number(values["taxRate"] || 0))
        : Number(values.amount || 0);
    const savedValues: Partial<ErpRecord> = {
      ...values,
      ...(module.key === "lpos" && values["orderType"] === "PO" ? { dueDate: "" } : {}),
      ...(module.key === "invoices" ? { quotation: "", customerOrder: "" } : {}),
      ...(module.key === "receipts" ? { status: "" } : {}),
      ...(hasLineItems ? { amount: total } : {}),
      ...(hasLineItems
        ? {
            lineItems: JSON.stringify(
              items.map((item) => ({
                type: item.type === "heading" ? "heading" : "item",
                ...(item.modelPartNumber ? { modelPartNumber: item.modelPartNumber } : {}),
                ...(item.supplier ? { supplier: item.supplier } : {}),
                description: item.description,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                ...(item.costing ? { costing: item.costing } : {}),
              })),
            ),
          }
        : {}),
      ...(SETTINGS_RATE_MODULES.has(module.key) ? { exchangeRate: settingsRate } : {}),
      ...(module.key === "invoices"
        ? {
            outstandingBalance:
              lineItemsTotal(
                readEditableLineItems(String(values["lineItems"] ?? "")),
                Number(values["taxRate"] || 0),
              ) - Number(values.amount || 0),
          }
        : {}),
      ...(module.key === "receipts"
        ? {
            outstandingBalance: receiptOutstandingBalance(
              String(values["invoiceAllocation"] ?? ""),
              total,
              invoices,
            ),
          }
        : {}),
    };
    setFormError("");
    setIsSaving(true);
    try {
      await onSave(savedValues);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The Supabase save failed.";
      setFormError(`Could not save this record to the demo database. ${message}`);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`max-h-[calc(100dvh-1rem)] overflow-y-auto ${documentWizard ? "sm:max-w-5xl" : "sm:max-w-2xl"}`}
      >
        <DialogHeader>
          <DialogTitle>
            {quotationWizard
              ? record
                ? "Edit quotation"
                : "New quotation"
              : record
                ? "Edit record"
                : module.key === "lpos"
                  ? "New LPO / PO"
                  : `New ${module.title.toLowerCase().replace(/s$/, "")}`}
          </DialogTitle>
          <DialogDescription>Changes are saved to the Supabase demo database.</DialogDescription>
        </DialogHeader>
        {documentWizard && (
          <nav
            aria-label={`${module.title} form steps`}
            className="max-w-full overflow-x-auto pb-1 sm:overflow-visible"
          >
            <ol
              className="grid min-w-max gap-2 sm:min-w-0"
              style={{
                gridTemplateColumns: `repeat(${documentSteps.length}, minmax(7rem, 1fr))`,
              }}
            >
              {documentSteps.map((step, index) => (
                <li
                  key={step}
                  aria-current={formStep === index ? "step" : undefined}
                  className={`min-w-28 rounded-lg border px-3 py-2 text-center text-xs font-medium sm:text-sm ${
                    formStep === index
                      ? "border-primary bg-primary/10 text-primary"
                      : formStep > index
                        ? "border-primary/40 text-foreground"
                        : "text-muted-foreground"
                  }`}
                >
                  <span className="mr-1.5 font-semibold">{index + 1}.</span>
                  {step}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <form onSubmit={submit} className="space-y-4" noValidate>
          {formError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-danger-soft/50 px-3 py-2.5 text-sm text-destructive"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {formError}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {module.fields
              .filter((field) => {
                if (documentWizard) {
                  const visible =
                    formStep === 0
                      ? ![
                          "lineItems",
                          "taxRate",
                          "vatApplicable",
                          "termsConditions",
                          "useDigitalSignature",
                        ].includes(field.key)
                      : formStep === costingStep && quotationWizard
                        ? field.key === "lineItems"
                        : formStep === lineItemsStep
                          ? field.key === "lineItems"
                          : [
                              "taxRate",
                              "vatApplicable",
                              "termsConditions",
                              "useDigitalSignature",
                            ].includes(field.key);
                  if (!visible) return false;
                }
                return (
                  (creating || field.key !== "status") &&
                  !(
                    module.key === "lpos" &&
                    field.key === "dueDate" &&
                    values["orderType"] === "PO"
                  ) &&
                  !(
                    module.key === "receipts" &&
                    creating &&
                    ["amount", "status", "dueDate"].includes(field.key)
                  )
                );
              })
              .map((field) =>
                field.type === "projectUpdates" ? (
                  <ProjectUpdatesField
                    key={field.key}
                    value={String(values[field.key] ?? "[]")}
                    status={String(values.status ?? module.statuses[0] ?? "")}
                    statuses={module.statuses}
                    onChange={(scopeProgress) =>
                      setValues((previous) => ({ ...previous, scopeProgress }))
                    }
                  />
                ) : field.key === "termsConditions" ? (
                  <TermsConditionsField
                    key={field.key}
                    value={String(values[field.key] ?? "")}
                    onChange={(terms) =>
                      setValues((previous) => ({ ...previous, termsConditions: terms }))
                    }
                  />
                ) : field.key === "lineItems" && quotationWizard && formStep === costingStep ? (
                  <QuotationCostingField
                    key={field.key}
                    value={String(values["lineItems"] ?? "")}
                    currency={String(values.currency ?? "UGX")}
                    taxRate={Number(values["taxRate"] || 0)}
                    onChange={(lineItems, total) =>
                      setValues((previous) => ({ ...previous, lineItems, amount: total }))
                    }
                  />
                ) : field.key === "lineItems" ? (
                  <LineItemsField
                    key={field.key}
                    value={String(values["lineItems"] ?? "")}
                    currency={String(values.currency ?? "UGX")}
                    taxRate={Number(values["taxRate"] || 0)}
                    isQuotation={module.key === "quotations"}
                    showCosting={false}
                    allowPriceOverride={quotationWizard && formStep === lineItemsStep}
                    onChange={(lineItems, total) =>
                      setValues((previous) => ({
                        ...previous,
                        lineItems,
                        ...(module.key === "invoices" ? {} : { amount: total }),
                        ...(module.key === "receipts"
                          ? {
                              outstandingBalance: receiptOutstandingBalance(
                                String(previous["invoiceAllocation"] ?? ""),
                                total,
                                invoices,
                              ),
                            }
                          : {}),
                        ...(module.key === "invoices"
                          ? {
                              outstandingBalance: total - Number(previous.amount || 0),
                            }
                          : {}),
                      }))
                    }
                  />
                ) : (
                  <FieldControl
                    key={field.key}
                    field={
                      field.key === "counterparty" && CUSTOMER_DOCUMENT_MODULES.has(module.key)
                        ? module.key === "quotations"
                          ? { ...field, type: "text", label: "Customer" }
                          : { ...field, type: "select", label: "Customer" }
                        : field.key === "project"
                          ? {
                              ...field,
                              type: "select",
                              label: "Related project (optional)",
                            }
                          : field
                    }
                    moduleKey={module.key}
                    value={values[field.key]}
                    purchaseOrders={toPurchaseOrderOptions(purchaseOrders)}
                    options={
                      field.key === "status"
                        ? module.statuses
                        : field.key === "counterparty" && CUSTOMER_DOCUMENT_MODULES.has(module.key)
                          ? customerOptions
                          : field.key === "project"
                            ? projectOptions
                            : module.key === "projects" && field.key === "quotation"
                              ? quotationOptions
                              : module.key === "receipts" && field.key === "invoiceAllocation"
                                ? invoiceOptions
                                : [
                                      "projects",
                                      "quotations",
                                      "invoices",
                                      "payment-vouchers",
                                      "deliveries",
                                      "lpos",
                                    ].includes(module.key) && field.key === "owner"
                                  ? responsibleUsers
                                  : field.options
                    }
                    optionLabels={
                      field.key === "counterparty" && CUSTOMER_DOCUMENT_MODULES.has(module.key)
                        ? Object.fromEntries(
                            customers.map((customer) => [customer.title, customer.title]),
                          )
                        : field.key === "project"
                          ? projectOptionLabels
                          : module.key === "projects" && field.key === "quotation"
                            ? quotationOptionLabels
                            : module.key === "receipts" && field.key === "invoiceAllocation"
                              ? invoiceOptionLabels
                              : [
                                    "projects",
                                    "quotations",
                                    "invoices",
                                    "payment-vouchers",
                                    "deliveries",
                                    "lpos",
                                  ].includes(module.key) && field.key === "owner"
                                ? responsibleUserOptionLabels
                                : undefined
                    }
                    disabled={field.key === "reference" && creating}
                    onError={setFormError}
                    onChange={(value) =>
                      setValues((previous) => {
                        if (field.key === "taxRate") {
                          const taxRate = Number(value || 0);
                          const total = lineItemsTotal(
                            readEditableLineItems(String(previous["lineItems"] ?? "")),
                            taxRate,
                          );
                          return {
                            ...previous,
                            taxRate: Number(value || 0),
                            ...(module.key === "invoices" ? {} : { amount: total }),
                            ...(module.key === "invoices"
                              ? { outstandingBalance: total - Number(previous.amount || 0) }
                              : {}),
                            ...(module.key === "receipts"
                              ? {
                                  outstandingBalance: receiptOutstandingBalance(
                                    String(previous["invoiceAllocation"] ?? ""),
                                    total,
                                    invoices,
                                  ),
                                }
                              : {}),
                          };
                        }
                        if (module.key === "quotations" && field.key === "vatApplicable") {
                          const taxRate = value === "Applicable" ? 18 : 0;
                          const total = lineItemsTotal(
                            readEditableLineItems(String(previous["lineItems"] ?? "")),
                            taxRate,
                          );
                          return {
                            ...previous,
                            vatApplicable: String(value),
                            taxRate,
                            amount: total,
                          };
                        }
                        if (field.key === "currency" && SETTINGS_RATE_MODULES.has(module.key)) {
                          return {
                            ...previous,
                            currency: String(value),
                            exchangeRate: getExchangeRateToUGX(String(value), settings) ?? "",
                          };
                        }
                        if (field.key === "project") {
                          const selected = projects.find((project) => project.title === value);
                          const customer = customers.find(
                            (item) => item.title === selected?.counterparty,
                          );
                          return {
                            ...previous,
                            project: String(value),
                            ...(selected &&
                            ["invoices", "deliveries", "quotations"].includes(module.key)
                              ? {
                                  procurementReference: String(
                                    selected["procurementReference"] || "",
                                  ),
                                }
                              : {}),
                            ...(selected && CUSTOMER_DOCUMENT_MODULES.has(module.key)
                              ? customerRecipientValues(customer)
                              : {}),
                            ...(module.key === "receipts"
                              ? { invoiceAllocation: "", outstandingBalance: "" }
                              : {}),
                            ...(selected && customerProjectModules.has(module.key)
                              ? { counterparty: selected.counterparty }
                              : {}),
                          };
                        }
                        if (
                          field.key === "counterparty" &&
                          CUSTOMER_DOCUMENT_MODULES.has(module.key)
                        ) {
                          const customer = customers.find((item) => item.title === value);
                          return {
                            ...previous,
                            counterparty: String(value),
                            ...(customer ? customerRecipientValues(customer) : {}),
                            ...(module.key === "receipts"
                              ? { invoiceAllocation: "", outstandingBalance: "" }
                              : {}),
                          };
                        }
                        if (module.key === "receipts" && field.key === "counterparty") {
                          return {
                            ...previous,
                            counterparty: String(value),
                            invoiceAllocation: "",
                            outstandingBalance: "",
                          };
                        }
                        if (module.key === "receipts" && field.key === "invoiceAllocation") {
                          const invoice = invoices.find((item) => item.reference === value);
                          return {
                            ...previous,
                            invoiceAllocation: String(value),
                            ...(invoice
                              ? {
                                  project: invoice.project,
                                  counterparty: invoice.counterparty,
                                  ...customerRecipientValues(
                                    customers.find(
                                      (customer) => customer.title === invoice.counterparty,
                                    ),
                                  ),
                                  currency: invoice.currency,
                                  amount: lineItemsTotal(
                                    readEditableLineItems(String(previous["lineItems"] ?? "")),
                                    Number(previous["taxRate"] || 0),
                                  ),
                                  outstandingBalance: receiptOutstandingBalance(
                                    String(value),
                                    lineItemsTotal(
                                      readEditableLineItems(String(previous["lineItems"] ?? "")),
                                      Number(previous["taxRate"] || 0),
                                    ),
                                    invoices,
                                  ),
                                }
                              : { outstandingBalance: "" }),
                          };
                        }
                        if (module.key === "projects" && field.key === "quotation") {
                          const quotation = sourceQuotations.find(
                            (candidate) => candidate.reference === value,
                          );
                          if (!quotation) return { ...previous, quotation: String(value) };
                          const lineItems = String(quotation["lineItems"] ?? "").trim();
                          const quotedTotal = lineItems
                            ? lineItemsTotal(
                                readEditableLineItems(lineItems),
                                Number(quotation["taxRate"] || 0),
                              )
                            : Number(quotation.amount || 0);
                          return {
                            ...previous,
                            quotation: String(value),
                            counterparty: quotation.counterparty,
                            ...customerRecipientValues(
                              customers.find(
                                (customer) => customer.title === quotation.counterparty,
                              ),
                            ),
                            amount: quotedTotal,
                            currency: quotation.currency || previous.currency || "UGX",
                          };
                        }
                        if (module.key === "invoices" && field.key === "amount") {
                          return {
                            ...previous,
                            amount: Number(value || 0),
                            outstandingBalance:
                              lineItemsTotal(
                                readEditableLineItems(String(previous["lineItems"] ?? "")),
                                Number(previous["taxRate"] || 0),
                              ) - Number(value || 0),
                          };
                        }
                        return { ...previous, [field.key]: value };
                      })
                    }
                  />
                ),
              )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
            >
              Cancel
            </Button>
            {documentWizard ? (
              <>
                {formStep > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setFormError("");
                      setFormStep((step) => Math.max(step - 1, 0));
                    }}
                  >
                    Back
                  </Button>
                )}
                {formStep < documentSteps.length - 1 ? (
                  <Button type="button" onClick={advanceDocumentStep}>
                    Next: {documentSteps[formStep + 1]}
                  </Button>
                ) : (
                  <Button type="submit" disabled={isSaving}>
                    {isSaving
                      ? "Saving…"
                      : record
                        ? "Save changes"
                        : `Create ${module.title.toLowerCase().replace(/s$/, "")}`}
                  </Button>
                )}
              </>
            ) : (
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : record ? "Save changes" : "Create record"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function readProjectUpdates(project: Partial<ErpRecord>): ProjectUpdate[] {
  const value = project["scopeProgress"];
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.flatMap((entry): ProjectUpdate[] => {
          if (!entry || typeof entry !== "object") return [];
          const update = entry as Record<string, unknown>;
          if (
            (update["type"] !== "Scope" && update["type"] !== "Progress") ||
            typeof update["text"] !== "string"
          ) {
            return [];
          }
          return [
            {
              id: String(update["id"] ?? `${update["createdAt"]}-${update["type"]}`),
              type: update["type"],
              status: String(update["status"] ?? project.status ?? ""),
              text: update["text"],
              createdAt: String(update["createdAt"] ?? project.date ?? todayEAT()),
            },
          ];
        });
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  const legacyDescription = typeof project.description === "string" ? project.description : "";
  if (!legacyDescription.trim()) return [];
  return [
    {
      id: `legacy-${String(project.reference ?? project.title ?? "scope")}`,
      type: "Scope",
      status: String(project.status ?? ""),
      text: legacyDescription,
      createdAt: String(project.date ?? todayEAT()),
    },
  ];
}

function ProjectUpdatesField({
  value,
  status,
  statuses,
  onChange,
}: {
  value: string;
  status: string;
  statuses: string[];
  onChange: (value: string) => void;
}) {
  const updates = readProjectUpdates({ scopeProgress: value, status });
  const [type, setType] = useState<ProjectUpdate["type"]>("Scope");
  const [text, setText] = useState("");

  const addUpdate = () => {
    if (!text.trim()) return;
    const update: ProjectUpdate = {
      id: globalThis.crypto?.randomUUID?.() ?? `project-update-${Date.now()}`,
      type,
      status,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    onChange(JSON.stringify([...updates, update]));
    setText("");
  };

  return (
    <section className="space-y-3 sm:col-span-2" aria-label="Scope and progress history">
      <div>
        <h3 className="text-sm font-semibold">Scope and progress history</h3>
        <p className="text-xs text-muted-foreground">
          Add updates as new layers. Earlier scope and progress entries are preserved.
        </p>
      </div>
      {updates.length > 0 && (
        <ol className="max-h-48 space-y-2 overflow-y-auto">
          {updates.map((update) => (
            <li key={update.id} className="rounded-md border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">{update.type}</span>
                <span className="text-xs text-muted-foreground">
                  {update.type === "Progress" ? `${update.status} · ` : ""}
                  {formatDate(update.createdAt)}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm">{update.text}</p>
            </li>
          ))}
        </ol>
      )}
      <div className="grid gap-3 sm:grid-cols-[minmax(10rem,0.35fr)_minmax(0,1fr)]">
        <label className="space-y-1.5 text-sm font-medium">
          Layer type
          <NativeSelect
            value={type}
            onChange={(event) => setType(event.target.value as ProjectUpdate["type"])}
            className="font-normal"
          >
            <option value="Scope">Scope change</option>
            <option value="Progress">Progress update</option>
          </NativeSelect>
        </label>
        {type === "Progress" && (
          <div className="space-y-1.5 text-sm font-medium">
            <span>Progress status</span>
            <p className="flex h-10 items-center rounded-md border border-dashed bg-muted/30 px-3 text-sm font-normal text-muted-foreground">
              {status || statuses[0] || "—"}
            </p>
          </div>
        )}
      </div>
      <Textarea
        aria-label={type === "Scope" ? "Scope change details" : "Progress update details"}
        placeholder={
          type === "Scope" ? "Describe the scope change…" : "Describe progress at this status…"
        }
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addUpdate}
          disabled={!text.trim()}
        >
          <Plus /> Add {type === "Scope" ? "scope layer" : "progress layer"}
        </Button>
      </div>
    </section>
  );
}

type EditableCosting = {
  enabled: boolean;
  listPrice: string;
  costPrice: string;
  freight: string;
  unbsRate: string;
  dutyRate: string;
  financingRate: string;
  markupRate: string;
};

type EditableLineItem = {
  type?: "item" | "heading";
  modelPartNumber?: string;
  supplier?: string;
  description: string;
  quantity: string;
  unitPrice: string;
  costing?: EditableCosting;
};

function newEditableCosting(): EditableCosting {
  return {
    enabled: true,
    listPrice: "",
    costPrice: "",
    freight: String(DEFAULT_QUOTATION_COSTING.freight),
    unbsRate: String(DEFAULT_QUOTATION_COSTING.unbsRate),
    dutyRate: String(DEFAULT_QUOTATION_COSTING.dutyRate),
    financingRate: String(DEFAULT_QUOTATION_COSTING.financingRate),
    markupRate: String(DEFAULT_QUOTATION_COSTING.markupRate),
  };
}

const quotationCostingFields = [
  { key: "listPrice", label: "List price (fallback cost basis)" },
  { key: "costPrice", label: "Cost price (base)" },
  { key: "freight", label: "Freight per unit" },
  { key: "unbsRate", label: "UNBS (%)" },
  { key: "dutyRate", label: "Duty (%)" },
  { key: "financingRate", label: "Financing (%)" },
  { key: "markupRate", label: "Markup (%)" },
] as const;

function readEditableCosting(value: unknown): EditableCosting | undefined {
  if (!value || typeof value !== "object") return undefined;
  const costing = value as Record<string, unknown>;
  return {
    enabled: costing["enabled"] === true,
    listPrice: String(costing["listPrice"] ?? ""),
    costPrice: String(costing["costPrice"] ?? ""),
    freight: String(costing["freight"] ?? DEFAULT_QUOTATION_COSTING.freight),
    unbsRate: String(costing["unbsRate"] ?? DEFAULT_QUOTATION_COSTING.unbsRate),
    dutyRate: String(costing["dutyRate"] ?? DEFAULT_QUOTATION_COSTING.dutyRate),
    financingRate: String(costing["financingRate"] ?? DEFAULT_QUOTATION_COSTING.financingRate),
    markupRate: String(costing["markupRate"] ?? DEFAULT_QUOTATION_COSTING.markupRate),
  };
}

function quotationCostingResult(costing?: EditableCosting): QuotationCostingResult | undefined {
  if (!costing?.enabled || (!costing.costPrice.trim() && !costing.listPrice.trim())) {
    return undefined;
  }
  const listPrice = costing.listPrice.trim() ? Number(costing.listPrice) : undefined;
  const inputs = {
    costPrice: costing.costPrice.trim() ? Number(costing.costPrice) : Number(listPrice),
    freight: costing.freight.trim() ? Number(costing.freight) : 0,
    unbsRate: costing.unbsRate.trim() ? Number(costing.unbsRate) : 0,
    dutyRate: costing.dutyRate.trim() ? Number(costing.dutyRate) : 0,
    financingRate: costing.financingRate.trim() ? Number(costing.financingRate) : 0,
    markupRate: costing.markupRate.trim() ? Number(costing.markupRate) : 0,
  };
  if (
    (listPrice !== undefined && (!Number.isFinite(listPrice) || listPrice < 0)) ||
    Object.values(inputs).some((amount) => !Number.isFinite(amount) || amount < 0)
  ) {
    return undefined;
  }
  return calculateQuotationCosting(inputs);
}

function readEditableLineItems(value: string): EditableLineItem[] {
  if (!value.trim()) return [{ description: "", quantity: "1", unitPrice: "" }];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      const rows = parsed.flatMap((entry): EditableLineItem[] => {
        if (!entry || typeof entry !== "object") return [];
        const line = entry as Record<string, unknown>;
        const costing = readEditableCosting(line["costing"]);
        return [
          {
            type: line["type"] === "heading" ? "heading" : "item",
            modelPartNumber: String(
              line["modelPartNumber"] ?? line["model"] ?? line["partNumber"] ?? "",
            ),
            supplier: String(line["supplier"] ?? ""),
            description: String(line["description"] ?? ""),
            quantity: String(line["quantity"] ?? "1"),
            unitPrice: String(line["unitPrice"] ?? ""),
            ...(costing ? { costing } : {}),
          },
        ];
      });
      if (rows.length) return rows;
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [description, quantity = "1", unitPrice = ""] = line
        .split("|")
        .map((part) => part.trim());
      return { description: description ?? line, quantity, unitPrice };
    });
}

function lineItemsSubtotal(rows: EditableLineItem[]) {
  return rows.reduce((sum, row) => {
    if (row.type === "heading") return sum;
    const quantity = Number(row.quantity);
    const unitPrice = Number(row.unitPrice);
    if (!row.description.trim() || !Number.isFinite(quantity) || !Number.isFinite(unitPrice)) {
      return sum;
    }
    return sum + quantity * unitPrice;
  }, 0);
}

function lineItemsTotal(rows: EditableLineItem[], taxRate = 0) {
  return lineItemsSubtotal(rows) * (1 + taxRate / 100);
}

function inferLegacyDocumentTaxRate(value: string) {
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      const totals = parsed.reduce(
        (result, item) => {
          if (!item || typeof item !== "object") return result;
          const line = item as Record<string, unknown>;
          const subtotal =
            Number(line["quantity"] ?? line["qty"]) * Number(line["unitPrice"] ?? line["price"]);
          const rate = Number(line["taxRate"] ?? line["tax_rate"] ?? line["tax"] ?? 0);
          if (!Number.isFinite(subtotal) || !Number.isFinite(rate)) return result;
          return {
            subtotal: result.subtotal + subtotal,
            tax: result.tax + (subtotal * rate) / 100,
          };
        },
        { subtotal: 0, tax: 0 },
      );
      return totals.subtotal > 0 ? (totals.tax / totals.subtotal) * 100 : 0;
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return 0;
}

function receiptOutstandingBalance(
  invoiceReference: string,
  receiptTotal: number,
  invoices: ErpRecord[],
): number | "" {
  const invoice = invoices.find((item) => item.reference === invoiceReference);
  if (!invoice) return "";
  return calculateReceiptOutstandingBalance(invoice, receiptTotal);
}

function TermsConditionsField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  type TermItem = { title: string; value: string };
  const readItems = (): TermItem[] => {
    if (!value.trim()) return [{ title: "", value: "" }];
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) {
        const items = parsed.flatMap((item): TermItem[] => {
          if (typeof item === "string") return [{ title: item, value: "" }];
          if (!item || typeof item !== "object") return [];
          const term = item as Record<string, unknown>;
          return [
            {
              title: String(term["title"] ?? term["name"] ?? ""),
              value: String(term["value"] ?? term["description"] ?? ""),
            },
          ];
        });
        return items.length ? items : [{ title: "", value: "" }];
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    return value
      .split(/\r?\n/)
      .filter(Boolean)
      .map((item) => ({ title: item, value: "" }));
  };
  const items = readItems();
  const update = (next: TermItem[]) => onChange(JSON.stringify(next));

  return (
    <section className="space-y-3 sm:col-span-2" aria-label="Terms and Conditions">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Terms &amp; Conditions</h3>
          <p className="text-xs text-muted-foreground">Add one condition per list item.</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => update([...items, { title: "", value: "" }])}
        >
          <Plus /> Add term
        </Button>
      </div>
      <div className="space-y-2">
        {items.map((item, index) => (
          <div key={index} className="flex items-start gap-2">
            <span className="mt-2.5 text-xs font-semibold text-muted-foreground">{index + 1}.</span>
            <div className="grid flex-1 gap-2 sm:grid-cols-2">
              <Input
                value={item.title}
                placeholder="Title, e.g. Validity"
                onChange={(event) =>
                  update(
                    items.map((entry, itemIndex) =>
                      itemIndex === index ? { ...entry, title: event.target.value } : entry,
                    ),
                  )
                }
              />
              <Textarea
                rows={2}
                value={item.value}
                placeholder="Value or description"
                onChange={(event) =>
                  update(
                    items.map((entry, itemIndex) =>
                      itemIndex === index ? { ...entry, value: event.target.value } : entry,
                    ),
                  )
                }
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove term ${index + 1}`}
              onClick={() => update(items.filter((_, itemIndex) => itemIndex !== index))}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
      </div>
    </section>
  );
}

function QuotationCostingField({
  value,
  currency,
  taxRate,
  onChange,
}: {
  value: string;
  currency: string;
  taxRate: number;
  onChange: (value: string, total: number) => void;
}) {
  const rows = value.trim() ? readEditableLineItems(value) : [];
  const costingResults = rows.map((row) => quotationCostingResult(row.costing));
  const updateRows = (next: EditableLineItem[]) => {
    const updated = next.map((row) => {
      if (!row.costing?.enabled) return row;
      const result = quotationCostingResult(row.costing);
      return result ? { ...row, unitPrice: String(result.unitSellingPrice) } : row;
    });
    onChange(JSON.stringify(updated), lineItemsTotal(updated, taxRate));
  };
  const updateRow = (index: number, update: (row: EditableLineItem) => EditableLineItem) =>
    updateRows(rows.map((row, rowIndex) => (rowIndex === index ? update(row) : row)));

  return (
    <section className="space-y-4 sm:col-span-2" aria-label="Quotation costing calculator">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Costing calculator</h3>
          <p className="text-xs text-muted-foreground">
            Optional. Calculated prices will prefill Step 3; you can also skip costing and enter
            prices manually there.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            updateRows([
              ...rows,
              {
                description: "",
                quantity: "1",
                unitPrice: "",
                supplier: "",
                modelPartNumber: "",
                costing: newEditableCosting(),
              },
            ])
          }
        >
          <Plus /> Add costed item
        </Button>
      </div>
      {!rows.some((row) => row.type !== "heading") && (
        <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          No costed items yet. Add one here or continue to enter manual line items in Step 3.
        </div>
      )}
      <div className="space-y-3">
        {rows.map((row, index) =>
          row.type === "heading" ? null : (
            <section key={index} className="space-y-3 rounded-lg border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cost item {String(index + 1).padStart(2, "0")}
                </span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <Switch
                      checked={Boolean(row.costing?.enabled)}
                      onCheckedChange={(enabled) =>
                        updateRow(index, (item) => ({
                          ...item,
                          costing: item.costing
                            ? { ...item.costing, enabled }
                            : newEditableCosting(),
                        }))
                      }
                      aria-label={`Use costing for item ${index + 1}`}
                    />
                    Use costing
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove cost item ${index + 1}`}
                    onClick={() => updateRows(rows.filter((_, rowIndex) => rowIndex !== index))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(7rem,0.6fr)]">
                <label className="space-y-1.5 text-sm font-medium">
                  Description
                  <Input
                    value={row.description}
                    placeholder="Describe the goods or service"
                    onChange={(event) =>
                      updateRow(index, (item) => ({ ...item, description: event.target.value }))
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Supplier
                  <Input
                    value={row.supplier ?? ""}
                    placeholder="Supplier name"
                    onChange={(event) =>
                      updateRow(index, (item) => ({ ...item, supplier: event.target.value }))
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Part number
                  <Input
                    value={row.modelPartNumber ?? ""}
                    placeholder="Model / part no."
                    onChange={(event) =>
                      updateRow(index, (item) => ({
                        ...item,
                        modelPartNumber: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Quantity
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={row.quantity}
                    onChange={(event) =>
                      updateRow(index, (item) => ({ ...item, quantity: event.target.value }))
                    }
                  />
                </label>
              </div>
              {row.costing?.enabled ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    Percentages are applied sequentially after freight. Cost price is the
                    calculation base; list price is used when cost price is blank.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {quotationCostingFields.map((field) => (
                      <label key={field.key} className="space-y-1.5 text-sm font-medium">
                        {field.label}
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={row.costing?.[field.key] ?? ""}
                          required={field.key === "costPrice" && !row.costing?.listPrice.trim()}
                          onChange={(event) =>
                            updateRow(index, (item) => ({
                              ...item,
                              costing: item.costing
                                ? { ...item.costing, [field.key]: event.target.value }
                                : newEditableCosting(),
                            }))
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm">
                      {costingResults[index] ? (
                        <>
                          Landed cost:{" "}
                          <b>{formatMoney(costingResults[index].landedCost, currency)}</b>
                          <span className="mx-2 text-muted-foreground">→</span>
                          Unit selling price:{" "}
                          <b>{formatMoney(costingResults[index].unitSellingPrice, currency)}</b>
                          <span className="ml-2 text-muted-foreground">
                            × {row.quantity || "0"} ={" "}
                            {formatMoney(
                              costingResults[index].unitSellingPrice * (Number(row.quantity) || 0),
                              currency,
                            )}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Enter a valid list or cost price and non-negative rates to calculate.
                        </span>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateRow(index, (item) => ({
                          ...item,
                          costing: item.costing
                            ? {
                                ...item.costing,
                                unbsRate: "15",
                                dutyRate: "10",
                                financingRate: "5",
                              }
                            : newEditableCosting(),
                        }))
                      }
                    >
                      Apply common rates (15/10/5%)
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Costing is off for this item. Enter its selling price in Step 3.
                </p>
              )}
            </section>
          ),
        )}
      </div>
    </section>
  );
}

function LineItemsField({
  value,
  currency,
  taxRate,
  isQuotation,
  showCosting,
  allowPriceOverride,
  onChange,
}: {
  value: string;
  currency: string;
  taxRate: number;
  isQuotation: boolean;
  showCosting?: boolean;
  allowPriceOverride?: boolean;
  onChange: (value: string, total: number) => void;
}) {
  const canEditCosting = showCosting ?? isQuotation;
  const rows = readEditableLineItems(value);
  const updateRows = (next: EditableLineItem[]) => {
    const updated = next.map((row) => {
      if (!row.costing?.enabled) return row;
      const result = quotationCostingResult(row.costing);
      return result ? { ...row, unitPrice: String(result.unitSellingPrice) } : row;
    });
    onChange(JSON.stringify(updated), lineItemsTotal(updated, taxRate));
  };
  const costingResults = rows.map((row) => quotationCostingResult(row.costing));
  const updateRow = (index: number, update: (row: EditableLineItem) => EditableLineItem) =>
    updateRows(rows.map((row, rowIndex) => (rowIndex === index ? update(row) : row)));
  const moveRow = (index: number, destination: number) => {
    if (destination < 0 || destination >= rows.length || destination === index) return;
    const next = [...rows];
    const [row] = next.splice(index, 1);
    if (!row) return;
    next.splice(destination, 0, row);
    updateRows(next);
  };
  const subtotal = lineItemsSubtotal(rows);
  const tax = (subtotal * taxRate) / 100;
  const total = subtotal + tax;

  return (
    <section className="space-y-3 sm:col-span-2" aria-label="Line items">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Line items</h3>
          <p className="text-xs text-muted-foreground">
            {allowPriceOverride
              ? "Review and edit lines prefilled from Step 2; editing a selling price makes that line manual. "
              : "Enter one item per row. "}
            {isQuotation && !allowPriceOverride ? "Cost-plus pricing is optional. " : ""}
            {isQuotation ? "VAT" : "Tax"} is calculated once on the document subtotal.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => updateRows([...rows, { description: "", quantity: "1", unitPrice: "" }])}
          >
            <Plus /> Add line item
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              updateRows([
                ...rows,
                { type: "heading", description: "", quantity: "", unitPrice: "" },
              ]);
            }}
          >
            <Plus /> Add title row
          </Button>
        </div>
      </div>
      <div className="space-y-3">
        {rows.map((row, index) =>
          row.type === "heading" ? (
            <div
              key={index}
              className="rounded-lg border border-l-4 border-l-emerald-600 bg-card p-3"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Title row
                </span>
                <div className="flex items-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Move title row up"
                    disabled={index === 0}
                    onClick={() => moveRow(index, index - 1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Move title row down"
                    disabled={index === rows.length - 1}
                    onClick={() => moveRow(index, index + 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove title row"
                    onClick={() => updateRows(rows.filter((_, rowIndex) => rowIndex !== index))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <Input
                value={row.description}
                placeholder="Optional highlight title"
                onChange={(event) =>
                  updateRows(
                    rows.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, description: event.target.value } : item,
                    ),
                  )
                }
              />
            </div>
          ) : (
            <div key={index} className="rounded-lg border bg-muted/20 p-3">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Item {String(index + 1).padStart(2, "0")}
                </span>
                <div className="flex items-center gap-1">
                  {canEditCosting && (
                    <label className="mr-2 flex items-center gap-2 text-xs font-medium normal-case">
                      <Switch
                        checked={Boolean(row.costing?.enabled)}
                        onCheckedChange={(enabled) =>
                          updateRow(index, (item) => ({
                            ...item,
                            costing: item.costing
                              ? { ...item.costing, enabled }
                              : newEditableCosting(),
                          }))
                        }
                        aria-label={`Use cost-plus pricing for item ${index + 1}`}
                      />
                      Cost-plus
                    </label>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Move item ${index + 1} up`}
                    disabled={index === 0}
                    onClick={() => moveRow(index, index - 1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Move item ${index + 1} down`}
                    disabled={index === rows.length - 1}
                    onClick={() => moveRow(index, index + 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove item ${index + 1}`}
                    disabled={rows.length === 1}
                    onClick={() => updateRows(rows.filter((_, rowIndex) => rowIndex !== index))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(7rem,0.8fr)_minmax(0,2fr)_minmax(5rem,0.7fr)_minmax(8rem,1fr)]">
                <label className="space-y-1.5 text-sm font-medium">
                  Model / Part no. (optional)
                  <Input
                    value={row.modelPartNumber ?? ""}
                    placeholder="Enter model or part number"
                    onChange={(event) =>
                      updateRows(
                        rows.map((item, rowIndex) =>
                          rowIndex === index
                            ? { ...item, modelPartNumber: event.target.value }
                            : item,
                        ),
                      )
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Description
                  <Textarea
                    rows={2}
                    value={row.description}
                    placeholder="Describe the goods or service"
                    onChange={(event) =>
                      updateRows(
                        rows.map((item, rowIndex) =>
                          rowIndex === index ? { ...item, description: event.target.value } : item,
                        ),
                      )
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Quantity
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={row.quantity}
                    onChange={(event) =>
                      updateRows(
                        rows.map((item, rowIndex) =>
                          rowIndex === index ? { ...item, quantity: event.target.value } : item,
                        ),
                      )
                    }
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium">
                  Unit price ({currency})
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.costing?.enabled && !costingResults[index] ? "" : row.unitPrice}
                    readOnly={Boolean(row.costing?.enabled && !allowPriceOverride)}
                    aria-label={
                      row.costing?.enabled
                        ? `Calculated unit price for item ${index + 1}`
                        : `Unit price for item ${index + 1}`
                    }
                    onChange={(event) => {
                      const next = rows.map((item, rowIndex) =>
                        rowIndex === index
                          ? {
                              ...item,
                              unitPrice: event.target.value,
                              ...(allowPriceOverride && item.costing
                                ? { costing: { ...item.costing, enabled: false } }
                                : {}),
                            }
                          : item,
                      );
                      if (allowPriceOverride) {
                        onChange(JSON.stringify(next), lineItemsTotal(next, taxRate));
                      } else {
                        updateRows(next);
                      }
                    }}
                  />
                </label>
              </div>
              {canEditCosting && row.costing?.enabled && (
                <div className="mt-4 space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold">Internal costing</h4>
                      <p className="text-xs text-muted-foreground">
                        Percentages apply sequentially after freight. Cost price is the calculation
                        base; list price is used when cost price is blank.
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Costing excludes installation, commissioning, maintenance, warranty, and
                        delivery; state any inclusions or exclusions in Terms &amp; Conditions.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateRow(index, (item) => ({
                          ...item,
                          costing: item.costing
                            ? {
                                ...item.costing,
                                unbsRate: "15",
                                dutyRate: "10",
                                financingRate: "5",
                              }
                            : newEditableCosting(),
                        }))
                      }
                    >
                      Apply common rates (15/10/5%)
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {quotationCostingFields.map((field) => (
                      <label key={field.key} className="space-y-1.5 text-sm font-medium">
                        {field.label}
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={row.costing?.[field.key] ?? ""}
                          required={field.key === "costPrice" && !row.costing?.listPrice.trim()}
                          onChange={(event) =>
                            updateRow(index, (item) => ({
                              ...item,
                              costing: item.costing
                                ? { ...item.costing, [field.key]: event.target.value }
                                : newEditableCosting(),
                            }))
                          }
                        />
                      </label>
                    ))}
                  </div>
                  {costingResults[index] ? (
                    <div className="grid gap-2 rounded-md bg-background/80 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <span>
                        Freight: <b>{formatMoney(Number(row.costing.freight || 0), currency)}</b>
                      </span>
                      <span>
                        UNBS: <b>{formatMoney(costingResults[index].unbsAmount, currency)}</b>
                      </span>
                      <span>
                        Duty: <b>{formatMoney(costingResults[index].dutyAmount, currency)}</b>
                      </span>
                      <span>
                        Financing:{" "}
                        <b>{formatMoney(costingResults[index].financingAmount, currency)}</b>
                      </span>
                      <span>
                        Landed cost:{" "}
                        <b>{formatMoney(costingResults[index].landedCost, currency)}</b>
                      </span>
                      <span>
                        Markup: <b>{formatMoney(costingResults[index].markupAmount, currency)}</b>
                      </span>
                      <span className="sm:col-span-2 lg:col-span-2">
                        Unit selling price:{" "}
                        <b>{formatMoney(costingResults[index].unitSellingPrice, currency)}</b>
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Enter a valid list or cost price and non-negative rates to calculate this
                      item.
                    </p>
                  )}
                </div>
              )}
              <p className="mt-2 text-right text-xs text-muted-foreground">
                Line subtotal:{" "}
                <span className="font-semibold text-foreground">
                  {formatMoney(
                    (Number(row.quantity) || 0) * (Number(row.unitPrice) || 0),
                    currency,
                  )}
                </span>
              </p>
            </div>
          ),
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 rounded-lg border bg-card px-4 py-3 text-sm">
        <span className="text-muted-foreground">
          Subtotal <b className="ml-1 text-foreground">{formatMoney(subtotal, currency)}</b>
        </span>
        <span className="text-muted-foreground">
          {isQuotation ? "VAT" : "Tax"} ({taxRate}%){" "}
          <b className="ml-1 text-foreground">{formatMoney(tax, currency)}</b>
        </span>
        <span className="font-semibold">
          Total incl. {isQuotation ? "VAT" : "tax"}{" "}
          <b className="ml-1">{formatMoney(total, currency)}</b>
        </span>
      </div>
    </section>
  );
}

function FieldControl({
  field,
  value,
  moduleKey,
  purchaseOrders,
  options,
  optionLabels,
  disabled,
  onError,
  onChange,
}: {
  field: ErpField;
  value: ErpRecord[keyof ErpRecord] | undefined;
  moduleKey: string;
  purchaseOrders: LinkedPurchaseOrderOption[];
  options?: string[] | undefined;
  optionLabels?: Record<string, string> | undefined;
  disabled?: boolean | undefined;
  onError?: ((message: string) => void) | undefined;
  onChange: (value: string | number | boolean) => void;
}) {
  const id = `record-${field.key}`;
  const readImage = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error("The selected signature image could not be read."));
      };
      reader.onerror = () =>
        reject(reader.error ?? new Error("The signature image could not be read."));
      reader.readAsDataURL(file);
    });
  return (
    <label
      htmlFor={id}
      className={`space-y-1.5 text-sm font-medium ${field.type === "textarea" ? "sm:col-span-2" : ""}`}
    >
      {field.label}
      {field.required && (
        <span className="ml-1 text-primary" aria-hidden>
          *
        </span>
      )}
      {field.type === "textarea" ? (
        <Textarea
          id={id}
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          required={field.required}
        />
      ) : field.type === "signature" ? (
        <div className="space-y-2">
          <Input
            id={id}
            type="file"
            accept="image/png,.png"
            disabled={disabled}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (file.type !== "image/png" || !file.name.toLowerCase().endsWith(".png")) {
                onError?.("Choose a PNG digital signature image.");
                event.target.value = "";
                return;
              }
              if (file.size > 512 * 1024) {
                onError?.("Signature images must be 512 KB or smaller.");
                event.target.value = "";
                return;
              }
              void readImage(file)
                .then((dataUrl) => {
                  const encoded = dataUrl.split(",")[1];
                  if (!encoded) throw new Error("The signature image is not a valid PNG.");
                  const bytes = atob(encoded);
                  const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
                  if (pngSignature.some((byte, index) => bytes.charCodeAt(index) !== byte)) {
                    throw new Error("The signature image is not a valid PNG.");
                  }
                  onError?.("");
                  onChange(dataUrl);
                })
                .catch((error: unknown) => {
                  console.error("Unable to validate the user's PNG signature image.", error);
                  onError?.("The signature must be a valid PNG file. Choose another PNG image.");
                });
            }}
          />
          {typeof value === "string" && /^data:image\/png;base64,/i.test(value) && (
            <div className="flex items-center gap-3">
              <img
                src={value}
                alt="Signature preview"
                className="h-12 max-w-40 object-contain object-left"
              />
              <Button type="button" variant="outline" size="sm" onClick={() => onChange("")}>
                Remove signature
              </Button>
            </div>
          )}
          <p className="text-xs font-normal text-muted-foreground">
            Digitally inserted on documents as a PNG image. It is not a cryptographically verified
            e-signature. Maximum 512 KB.
          </p>
        </div>
      ) : field.key === "lpo" && ["invoices", "deliveries"].includes(moduleKey) ? (
        <LinkedPurchaseOrderSelect
          value={String(value ?? "")}
          orders={purchaseOrders}
          onChange={onChange}
          disabled={disabled}
          ariaLabel={field.label}
          id={id}
        />
      ) : field.type === "select" ? (
        <NativeSelect
          id={id}
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          required={field.required}
          disabled={disabled}
          className="font-normal"
        >
          <option value="">Select…</option>
          {(options ?? []).map((option) => (
            <option key={option} value={option}>
              {optionLabels?.[option] ?? option}
            </option>
          ))}
        </NativeSelect>
      ) : field.type === "readonly" ? (
        <output
          id={id}
          className="flex min-h-10 w-full items-center rounded-md border border-dashed bg-muted/30 px-3 py-2 text-sm font-normal text-muted-foreground"
        >
          {String(value ?? "").trim() ||
            (field.key === "outstandingBalance"
              ? "Select a related invoice to calculate"
              : "Not configured — set in System Settings")}
        </output>
      ) : field.type === "checkbox" && field.key === "useDigitalSignature" ? (
        <div className="space-y-2">
          <Switch
            id={id}
            checked={Boolean(value)}
            onCheckedChange={onChange}
            disabled={disabled}
            aria-label={field.label}
          />
          <p className="text-xs font-normal text-muted-foreground">
            When enabled, the document uses the responsible user's saved signature image. Turn it
            off to leave a line for signing by hand.
          </p>
        </div>
      ) : field.type === "checkbox" ? (
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          disabled={disabled}
          className="ml-2 size-4 accent-primary"
        />
      ) : (
        <>
          <Input
            id={id}
            list={
              field.key === "counterparty" && moduleKey === "quotations"
                ? `${id}-options`
                : undefined
            }
            type={field.type ?? "text"}
            value={String(value ?? "")}
            onChange={(event) =>
              onChange(
                field.type === "number"
                  ? event.target.value === ""
                    ? ""
                    : Number(event.target.value)
                  : event.target.value,
              )
            }
            required={field.required}
            disabled={disabled}
            min={field.type === "number" ? "0" : undefined}
            step={field.type === "number" ? "0.01" : undefined}
          />
          {field.key === "counterparty" && moduleKey === "quotations" && (
            <datalist id={`${id}-options`}>
              {(options ?? []).map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          )}
        </>
      )}
    </label>
  );
}

function renderCell(record: ErpRecord, key: keyof ErpRecord) {
  const value = record[key];
  if (key === "status") {
    const status = String(value);
    const tone = isOverdueRecord(record)
      ? "danger"
      : /paid|approved|complete|delivered|resolved|active|read|accepted|allocated/i.test(status)
        ? "positive"
        : /overdue|rejected|cancelled|critical|at risk|unpaid/i.test(status)
          ? "danger"
          : /awaiting|review|partial|progress|transit|unread/i.test(status)
            ? "warning"
            : "neutral";
    return <StatusBadge label={status} tone={tone} />;
  }
  if (key === "amount") return formatMoney(Number(value || 0), record.currency);
  if (key === "date" || key === "dueDate" || key === "validityDate") {
    const dateValue = String(value ?? "");
    return dateValue.includes("T") ? formatDateTime(dateValue) : formatDate(dateValue);
  }
  if (key === "reference")
    return <span className="ref-code text-muted-foreground">{String(value ?? "—")}</span>;
  return String(value ?? "—") || "—";
}

function isOverdueRecord(record: ErpRecord) {
  const resolvedStatuses = new Set([
    "paid",
    "void",
    "voided",
    "cancelled",
    "closed",
    "completed",
    "resolved",
    "delivered",
    "received",
  ]);
  const status = record.status.trim().toLowerCase();
  const dueDate = record.dueDate?.slice(0, 10);
  return (
    /overdue/i.test(status) ||
    Boolean(
      dueDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(dueDate) &&
      dueDate < todayEAT() &&
      !resolvedStatuses.has(status),
    )
  );
}

function sortableValue(value: ErpRecord[keyof ErpRecord]) {
  return typeof value === "string" || typeof value === "number" ? value : null;
}

function csvValue(record: ErpRecord, key: keyof ErpRecord) {
  const value = record[key];
  return key === "amount"
    ? `${record.currency} ${String(value)}`
    : key === "date" || key === "dueDate" || key === "validityDate"
      ? formatDate(String(value ?? ""))
      : typeof value === "string" || typeof value === "number"
        ? value
        : "";
}

function projectLinkedGroups(project: ErpRecord) {
  const definitions = [
    { key: "issues", label: "Project issues" },
    { key: "quotations", label: "Quotations" },
    { key: "customer-orders", label: "Customer purchase orders" },
    { key: "invoices", label: "Customer invoices" },
    { key: "supplier-invoices", label: "Supplier invoices" },
    { key: "lpos", label: "Supplier LPOs" },
    { key: "payment-vouchers", label: "Payment vouchers" },
    { key: "credit-notes", label: "Credit notes" },
    { key: "refunds", label: "Refunds" },
    { key: "deliveries", label: "Delivery notes" },
    { key: "documents", label: "Documents" },
  ];
  return definitions.map((definition) => ({
    ...definition,
    records: getRecords(definition.key).filter((record) => {
      if (record.archived) return false;
      if (
        record.project === project.title ||
        record.project === project.reference ||
        record.counterparty === project.title
      ) {
        return true;
      }
      if (definition.key !== "documents") return false;
      const documentProjectReferences = record.counterparty.split("·").map((part) => part.trim());
      return (
        documentProjectReferences.includes(project.title) ||
        documentProjectReferences.includes(project.reference)
      );
    }),
  }));
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function HistoryEntry({
  action,
  actor,
  at,
  details,
  reason,
  context,
  moduleKey,
}: {
  action: string;
  actor: string;
  at: string;
  details?: string | undefined;
  reason?: string | undefined;
  context?: string | undefined;
  moduleKey: string;
}) {
  const changes = details ? parseHistoryChanges(details, moduleKey) : [];
  return (
    <li className="rounded-lg border bg-background p-3 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{action}</p>
          {context && <p className="mt-0.5 truncate text-xs text-muted-foreground">{context}</p>}
        </div>
        <time className="shrink-0 text-xs tabular text-muted-foreground" dateTime={at}>
          {formatDateTime(at)}
        </time>
      </div>
      {changes.length > 0 ? (
        <dl className="mt-3 space-y-2 border-t pt-2">
          {changes.map((change, index) => (
            <div
              key={`${change.label}-${index}`}
              className="grid gap-1 sm:grid-cols-[minmax(7rem,0.65fr)_minmax(0,1.35fr)] sm:gap-3"
            >
              <dt className="text-xs font-medium text-muted-foreground">{change.label}</dt>
              <dd className="min-w-0 text-xs">
                <span className="break-words whitespace-pre-wrap">{change.before}</span>
                <span className="mx-1.5 text-muted-foreground" aria-label="changed to">
                  →
                </span>
                <span className="break-words whitespace-pre-wrap font-medium">{change.after}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        details && <p className="mt-2 border-t pt-2 text-xs text-muted-foreground">{details}</p>
      )}
      {reason && <p className="mt-2 text-xs text-muted-foreground">Reason: {reason}</p>}
      <p className="mt-2 text-xs text-muted-foreground">{actor}</p>
    </li>
  );
}

function parseHistoryChanges(details: string, moduleKey: string) {
  const fieldLabels = new Map(
    (ERP_MODULES.find((item) => item.key === moduleKey)?.fields ?? []).map((field) => [
      field.key,
      field.label,
    ]),
  );
  const segments = details.split(/; (?=[\w.[\]-]+: )/);
  const changes = segments.flatMap((segment) => {
    const match = /^([^:]+): (.*?) → (.*)$/s.exec(segment);
    if (!match) return [];
    const [, key, before = "", after = ""] = match;
    if (key === undefined) return [];
    return [
      {
        label:
          fieldLabels.get(key) ??
          key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase()),
        before: formatHistoryValue(key, before),
        after: formatHistoryValue(key, after),
      },
    ];
  });
  return changes;
}

function formatHistoryValue(key: string, value: string) {
  if (value === "—" || !value.trim()) return value || "—";
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed) && !isHistoryObject(parsed)) return value;
    if (key === "termsConditions") {
      return (
        (Array.isArray(parsed) ? parsed : [parsed])
          .flatMap((entry) => {
            if (!isHistoryObject(entry)) return [];
            const term = entry;
            const title = String(term["title"] ?? "").trim();
            const content = String(term["value"] ?? "").trim();
            return [title ? `${title}${content ? `: ${content}` : ""}` : content].filter(Boolean);
          })
          .join(" · ") || "No terms"
      );
    }
    if (key === "lineItems") {
      return (
        (Array.isArray(parsed) ? parsed : [parsed])
          .flatMap((entry) => {
            if (!isHistoryObject(entry)) return [];
            const line = entry;
            const description = String(line["description"] ?? "").trim();
            if (!description) return [];
            return [
              line["type"] === "heading"
                ? description
                : `${description} (Qty ${String(line["quantity"] ?? "1")}${line["unitPrice"] ? ` · ${String(line["unitPrice"])} each` : ""})`,
            ];
          })
          .join(" · ") || "No items"
      );
    }
    return Array.isArray(parsed)
      ? parsed.map(formatHistoryEntry).filter(Boolean).join(" · ") || "No entries"
      : formatHistoryEntry(parsed);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return value;
  }
}

function isHistoryObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatHistoryEntry(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (!isHistoryObject(value)) {
    return Array.isArray(value)
      ? value.map(formatHistoryEntry).filter(Boolean).join(", ")
      : String(value);
  }
  return Object.entries(value)
    .filter(([, entry]) => entry !== null && entry !== undefined && entry !== "")
    .map(([key, entry]) => {
      const label = key
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/^./, (letter) => letter.toUpperCase());
      const formatted = formatHistoryEntry(entry);
      return formatted ? `${label}: ${formatted}` : "";
    })
    .filter(Boolean)
    .join(" · ");
}

function DetailList({
  title = "Details",
  module,
  record,
  onSaveField,
  items,
}: {
  title?: string;
  module?: ErpModule;
  record?: ErpRecord;
  onSaveField?: (values: Partial<ErpRecord>) => void;
  items: { key?: string; label: string; value: ReactNode; editable?: boolean; field?: ErpField }[];
}) {
  const purchaseOrders = useRecords("lpos").filter((order) => !order.archived);
  const purchaseOrderOptions = toPurchaseOrderOptions(purchaseOrders);

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex items-center justify-between border-b px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Click the edit icon to update each value.
          </p>
        </div>
      </div>
      <dl className="divide-y">
        {items.map((item) => {
          const field = item.field;
          let value: ReactNode = (
            <div className="break-words whitespace-pre-wrap">{item.value}</div>
          );
          if (record && module && onSaveField && field) {
            if (item.key === "termsConditions") {
              value = (
                <EditableTermsConditions
                  value={String(record[field.key] ?? "")}
                  onSave={(next) => onSaveField({ [field.key]: next })}
                />
              );
            } else if (item.key === "lineItems") {
              value = (
                <EditableLineItems
                  record={record}
                  module={module}
                  onSave={onSaveField}
                  display={item.value}
                />
              );
            } else {
              value = (
                <EditableDetailValue
                  module={module}
                  field={field}
                  value={String(record[field.key] ?? "")}
                  display={item.value}
                  editable={item.editable ?? false}
                  purchaseOrders={
                    ["invoices", "deliveries"].includes(module.key) && field.key === "lpo"
                      ? purchaseOrderOptions
                      : undefined
                  }
                  onSave={(next) => onSaveField({ [field.key]: next })}
                />
              );
            }
          }
          return (
            <div
              key={item.key ?? item.label}
              className="group grid min-w-0 gap-2 px-5 py-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.7fr)] sm:gap-5"
            >
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {item.label}
              </dt>
              <dd className="min-w-0 text-sm font-medium">{value}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

type DetailTerm = { title: string; value: string };

function readDetailTerms(value: string): DetailTerm[] {
  if (!value.trim()) return [{ title: "", value: "" }];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      const terms = parsed.flatMap((item): DetailTerm[] => {
        if (typeof item === "string") return [{ title: item, value: "" }];
        if (!item || typeof item !== "object") return [];
        const term = item as Record<string, unknown>;
        return [
          {
            title: String(term["title"] ?? term["name"] ?? ""),
            value: String(term["value"] ?? term["description"] ?? ""),
          },
        ];
      });
      if (terms.length) return terms;
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  return value
    .split(/\r?\n/)
    .filter(Boolean)
    .map((title) => ({ title, value: "" }));
}

function EditableTermsConditions({
  value,
  onSave,
}: {
  value: string;
  onSave: (value: string) => void;
}) {
  const sourceTerms = readDetailTerms(value);
  const [editing, setEditing] = useState(false);
  const [terms, setTerms] = useState(sourceTerms);
  useEffect(() => setTerms(readDetailTerms(value)), [value]);

  const save = (next: DetailTerm[]) => {
    setTerms(next);
    onSave(JSON.stringify(next));
  };

  if (!editing) {
    return (
      <div className="space-y-2">
        <div className="flex justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil /> Edit terms
          </Button>
        </div>
        {sourceTerms.map((term, index) =>
          term.title || term.value ? (
            <div key={`${term.title}-${index}`} className="rounded-md border px-3 py-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {term.title || `Term ${index + 1}`}
              </p>
              {term.value && (
                <p className="mt-1 whitespace-pre-wrap text-sm font-medium">{term.value}</p>
              )}
            </div>
          ) : null,
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {terms.map((term, index) => (
        <div key={index} className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
          <Input
            value={term.title}
            placeholder="Title, e.g. Validity"
            aria-label={`Term ${index + 1} title`}
            onChange={(event) =>
              save(
                terms.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, title: event.target.value } : item,
                ),
              )
            }
          />
          <Textarea
            rows={2}
            value={term.value}
            placeholder="Value or description"
            aria-label={`Term ${index + 1} value`}
            onChange={(event) =>
              save(
                terms.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, value: event.target.value } : item,
                ),
              )
            }
          />
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => save([...terms, { title: "", value: "" }])}
        >
          <Plus /> Add term
        </Button>
        <Button type="button" size="sm" onClick={() => setEditing(false)}>
          <Check /> Done
        </Button>
      </div>
    </div>
  );
}

function EditableDetailValue({
  module,
  field,
  value,
  display,
  editable,
  purchaseOrders,
  onSave,
}: {
  module: ErpModule;
  field: ErpField;
  value: string;
  display: ReactNode;
  editable: boolean;
  purchaseOrders?: LinkedPurchaseOrderOption[] | undefined;
  onSave: (value: string | boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  if (!editing) {
    if (field.key === "useDigitalSignature" && editable) {
      return (
        <div className="space-y-2">
          <Switch checked={value === "true"} onCheckedChange={onSave} aria-label={field.label} />
          <p className="text-xs text-muted-foreground">
            Turn off to leave a line for signing by hand.
          </p>
        </div>
      );
    }

    return (
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0 break-words whitespace-pre-wrap">{display}</div>
        {editable && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 opacity-60 group-hover:opacity-100"
            aria-label={`Edit ${field.label}`}
            onClick={() => setEditing(true)}
          >
            <Pencil />
          </Button>
        )}
      </div>
    );
  }

  const save = () => {
    onSave(draft);
    setEditing(false);
  };
  const activeUsers = getRecords("users")
    .filter((user) => !user.archived && String(user.status ?? "Active") === "Active")
    .map((user) => String(user.title ?? user["name"] ?? "").trim())
    .filter(Boolean);
  const dropdownOptions =
    field.key === "status"
      ? module.statuses
      : ["owner", "responsiblePerson"].includes(field.key) ||
          /responsible person/i.test(field.label)
        ? activeUsers
        : field.key === "currency"
          ? field.options?.length
            ? field.options
            : ["UGX", "USD", "EUR", "KES"]
          : field.type === "select"
            ? (field.options ?? [])
            : null;

  return (
    <div className="flex items-start gap-2">
      {field.key === "useDigitalSignature" ? (
        <div className="space-y-2">
          <Switch
            checked={draft === "true"}
            onCheckedChange={(checked) => {
              onSave(checked);
              setEditing(false);
            }}
            aria-label={field.label}
          />
          <p className="text-xs text-muted-foreground">
            Turn off to leave a line for signing by hand.
          </p>
        </div>
      ) : field.key === "lpo" && purchaseOrders ? (
        <LinkedPurchaseOrderSelect
          value={draft}
          orders={purchaseOrders}
          onChange={setDraft}
          ariaLabel={field.label}
          className="h-9 flex-1"
        />
      ) : dropdownOptions ? (
        <NativeSelect
          aria-label={field.label}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          className="h-9 flex-1"
        >
          {!dropdownOptions.includes(draft) && draft && <option value={draft}>{draft}</option>}
          {dropdownOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </NativeSelect>
      ) : field.type === "textarea" ? (
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          className="min-h-24"
        />
      ) : (
        <Input
          type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      )}
      <Button type="button" size="icon" variant="outline" aria-label="Save" onClick={save}>
        <Check />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label="Cancel"
        onClick={() => {
          setDraft(value);
          setEditing(false);
        }}
      >
        <X />
      </Button>
    </div>
  );
}

function EditableLineItems({
  record,
  module,
  onSave,
  display,
}: {
  record: ErpRecord;
  module: ErpModule;
  onSave: (values: Partial<ErpRecord>) => void;
  display: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const sourceRows = readEditableLineItems(String(record["lineItems"] ?? ""));
  const [rows, setRows] = useState(sourceRows);
  const lineItemsValue = String(record["lineItems"] ?? "");
  useEffect(() => {
    if (!editing) setRows(readEditableLineItems(lineItemsValue));
  }, [lineItemsValue, editing]);
  const saveRows = (next: EditableLineItem[]) => {
    setRows(next);
    const taxRate = Number(record["taxRate"] || 0);
    const values: Partial<ErpRecord> = {
      lineItems: JSON.stringify(
        next.map((item) => ({
          type: item.type === "heading" ? "heading" : "item",
          ...(item.modelPartNumber ? { modelPartNumber: item.modelPartNumber } : {}),
          ...(item.supplier ? { supplier: item.supplier } : {}),
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          ...(item.costing ? { costing: item.costing } : {}),
        })),
      ),
      amount: lineItemsTotal(next, taxRate),
    };
    if (module.key === "invoices") values["outstandingBalance"] = values.amount ?? 0;
    onSave(values);
  };
  const moveRow = (index: number, destination: number) => {
    if (destination < 0 || destination >= rows.length || destination === index) return;
    const next = [...rows];
    const [row] = next.splice(index, 1);
    if (!row) return;
    next.splice(destination, 0, row);
    saveRows(next);
  };

  if (!editing) {
    return (
      <div>
        <div className="mb-2 flex justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil /> Edit items
          </Button>
        </div>
        {display}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {rows.map((row, index) =>
        row.type === "heading" ? (
          <div
            key={index}
            className="grid gap-2 rounded-md border-l-4 border-emerald-600 bg-emerald-50 p-3 dark:bg-emerald-950/30"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Title row
              </span>
              <div className="flex items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Move title row ${index + 1} up`}
                  disabled={index === 0}
                  onClick={() => moveRow(index, index - 1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Move title row ${index + 1} down`}
                  disabled={index === rows.length - 1}
                  onClick={() => moveRow(index, index + 1)}
                >
                  <ArrowDown />
                </Button>
              </div>
            </div>
            <Input
              value={row.description}
              aria-label={`Title row ${index + 1}`}
              onChange={(event) => {
                const next = rows.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, description: event.target.value } : item,
                );
                saveRows(next);
              }}
            />
          </div>
        ) : (
          <div
            key={index}
            className="grid gap-2 rounded-md border bg-background p-3 sm:grid-cols-[0.8fr_2fr_0.55fr_0.8fr]"
          >
            <Input
              value={row.modelPartNumber ?? ""}
              aria-label="Model or part number"
              placeholder="Part no."
              onChange={(event) =>
                saveRows(
                  rows.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, modelPartNumber: event.target.value } : item,
                  ),
                )
              }
            />
            <Input
              value={row.description}
              aria-label="Item description"
              placeholder="Description"
              onChange={(event) =>
                saveRows(
                  rows.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, description: event.target.value } : item,
                  ),
                )
              }
            />
            <Input
              type="number"
              value={row.quantity}
              aria-label="Quantity"
              onChange={(event) =>
                saveRows(
                  rows.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, quantity: event.target.value } : item,
                  ),
                )
              }
            />
            <Input
              type="number"
              value={row.unitPrice}
              aria-label="Unit price"
              placeholder="Unit price"
              onChange={(event) =>
                saveRows(
                  rows.map((item, itemIndex) =>
                    itemIndex === index
                      ? {
                          ...item,
                          unitPrice: event.target.value,
                          ...(item.costing ? { costing: { ...item.costing, enabled: false } } : {}),
                        }
                      : item,
                  ),
                )
              }
            />
          </div>
        ),
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          saveRows([...rows, { type: "item", description: "", quantity: "1", unitPrice: "" }])
        }
      >
        <Plus /> Add line item
      </Button>{" "}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          saveRows([...rows, { type: "heading", description: "", quantity: "", unitPrice: "" }])
        }
      >
        <Plus /> Add title row
      </Button>
      <div className="pt-2">
        <Button type="button" size="sm" onClick={() => setEditing(false)}>
          <Check /> Done
        </Button>
      </div>
    </div>
  );
}

function formatRecordField(
  record: ErpRecord,
  field: ErpField,
  transactionDocument: TransactionDocumentModel | null,
  showLineItemTotal: boolean,
): ReactNode {
  if (field.type === "signature") {
    return record["digitalSignature"] ? "Signature image configured" : "No signature image";
  }
  if (field.key === "lineItems" && transactionDocument) {
    return (
      <LineItemsDisplay
        lines={transactionDocument.lines}
        currency={String(record.currency || "UGX")}
        showTotal={showLineItemTotal}
      />
    );
  }
  if (field.key === "termsConditions") {
    const terms = readDetailTerms(String(record[field.key] ?? ""));
    return terms.some((term) => term.title || term.value) ? (
      <div className="space-y-2">
        {terms.map((term, index) =>
          term.title || term.value ? (
            <div key={`${term.title}-${index}`} className="rounded-md border px-3 py-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {term.title || `Term ${index + 1}`}
              </p>
              {term.value && (
                <p className="mt-1 whitespace-pre-wrap text-sm font-medium">{term.value}</p>
              )}
            </div>
          ) : null,
        )}
      </div>
    ) : (
      "—"
    );
  }
  if (field.key === "amount") {
    return formatMoney(Number(record[field.key] || 0), String(record.currency || "UGX"));
  }
  if (field.key === "date" || field.key === "dueDate" || field.type === "date") {
    return formatDate(String(record[field.key] || ""));
  }
  return String(record[field.key] ?? "—") || "—";
}
