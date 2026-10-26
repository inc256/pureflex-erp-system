import { createFileRoute, notFound, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Archive,
  ArrowLeft,
  Check,
  Clock3,
  Copy,
  Eye,
  FileUp,
  MessageCircle,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { DataTable, type Column, type TableFilter } from "@/components/common/DataTable";
import { ImportCsvDialog } from "@/components/common/ImportCsvDialog";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { LineItemsDisplay, TransactionDocument } from "@/components/common/TransactionDocument";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  DEMO_MODULES,
  addProjectComment,
  archiveDemoRecord,
  calculateReceiptOutstandingBalance,
  getDemoRecords,
  getProjectComments,
  saveDemoRecord,
  useProjectComments,
  useDemoRecords,
  getExchangeRateToUGX,
  type DemoField,
  type DemoModule,
  type DemoRecord,
  type ProjectUpdate,
} from "@/lib/demo-store";
import { formatDate, formatDateTime, formatMoney, todayEAT } from "@/lib/format";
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
]);
const SETTINGS_RATE_MODULES = new Set(["quotations", "invoices", "lpos"]);

function ModuleRoute() {
  const { module: moduleKey } = Route.useParams();
  const module = DEMO_MODULES.find((item) => item.key === moduleKey);
  if (!module) throw notFound();
  return (
    <AppShell>
      <ModulePage module={module} />
    </AppShell>
  );
}

function ModulePage({ module }: { module: DemoModule }) {
  const router = useRouter();
  const searchStr = useRouterState({ select: (state) => state.location.searchStr });
  const records = useDemoRecords(module.key);
  const routeSearch = new URLSearchParams(searchStr);
  const selectedProjectId = module.key === "projects" ? routeSearch.get("project") : null;
  const selectedProject = selectedProjectId
    ? records.find((record) => record.id === selectedProjectId)
    : undefined;
  const selectedRecordId = PAGE_DETAIL_MODULES.has(module.key) ? routeSearch.get("record") : null;
  const selectedRecord = selectedRecordId
    ? records.find((record) => record.id === selectedRecordId)
    : undefined;
  const returnToProjectId = routeSearch.get("fromProject");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<DemoRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [details, setDetails] = useState<DemoRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<DemoRecord | null>(null);
  const [archiveMode, setArchiveMode] = useState<"archive" | "restore">("archive");
  const [archiveReason, setArchiveReason] = useState("");
  const [decisionTarget, setDecisionTarget] = useState<DemoRecord | null>(null);
  const [decisionStatus, setDecisionStatus] = useState("");
  const [decisionReason, setDecisionReason] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const visibleRecords = records.filter((row) => row.archived === showArchived);
  const filters: TableFilter<DemoRecord>[] = [
    ...(module.action === "audit" || !module.statuses.length
      ? []
      : [
          {
            id: "status",
            label: "Status",
            options: module.statuses.map((status) => ({ value: status, label: status })),
            predicate: (row: DemoRecord, value: string) => row.status === value,
          },
        ]),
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

  const columns = useMemo<Column<DemoRecord>[]>(
    () =>
      module.columns.map(({ key, label }, index) => ({
        id: key,
        header: label,
        cell: (row) => renderCell(row, key),
        sortValue: (row) => sortableValue(row[key]),
        csv: (row) => csvValue(row, key),
        className: key === "reference" ? "whitespace-nowrap" : undefined,
        hideOnMobile: module.columns.length > 4 && index > 2,
      })),
    [module],
  );

  const searchText = (row: DemoRecord) =>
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
      ? createTransactionDocument(
          module.key,
          details,
          getDemoRecords("settings").find((setting) => setting.title === "Company name")
            ?.description || "Pureflex Systems Integration Ltd",
        )
      : null;

  const startCreate = () => {
    setEditing(null);
    setCreating(true);
  };

  const openRecord = (row: DemoRecord) => {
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
    saveDemoRecord(module.key, {
      reference: nextReference(module, records),
      title: file.name,
      category: file.type || extension,
      counterparty: "Local demo metadata only",
      date: todayEAT(),
      owner: "Miriam Atim",
      status: "Metadata only",
      description:
        "The file itself was not uploaded. Connect secure file storage before using real attachments.",
    });
    toast.info("Saved file metadata only. Binary uploads are disabled in the local demo.");
    if (fileInput.current) fileInput.current.value = "";
  };

  const columnsWithActions = [
    ...columns,
    {
      id: "actions",
      header: "",
      cell: (row: DemoRecord) => {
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
            {module.action === "approval" ? (
              row.status === "Awaiting review" ? (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Approve ${row.reference}`}
                    onClick={() => openDecision(row, "Approved")}
                  >
                    <Check /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Return ${row.reference}`}
                    onClick={() => openDecision(row, "Returned for correction")}
                  >
                    Return
                  </Button>
                </>
              ) : (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`View ${row.reference}`}
                  onClick={() => openRecord(row)}
                >
                  <Eye />
                </Button>
              )
            ) : module.action === "notification" ? (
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
                    saveDemoRecord(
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
          </div>
        );
      },
      className: module.key === "projects" ? "w-32 sm:w-40" : "w-40",
    } satisfies Column<DemoRecord>,
  ];

  function openDecision(row: DemoRecord, status: string) {
    setDecisionTarget(row);
    setDecisionStatus(status);
    setDecisionReason("");
  }

  function duplicateProject(row: DemoRecord) {
    saveDemoRecord(module.key, {
      reference: nextReference(module, records),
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

  function decide() {
    if (!decisionReason.trim()) {
      toast.error("Enter a reason for this approval decision.");
      return;
    }
    if (decisionTarget) {
      saveDemoRecord(
        module.key,
        { status: decisionStatus },
        decisionTarget.id,
        decisionReason.trim(),
      );
      toast.success(`Record ${decisionStatus.toLowerCase()} in the local demo.`);
    }
    setDecisionTarget(null);
  }

  function changeRecordStatus(record: DemoRecord, status: string) {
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
      const openDeliveries = getDemoRecords("deliveries").filter(
        (delivery) => delivery.project === record.title && delivery.status !== "Delivered",
      );
      const hasHandoverEvidence = getDemoRecords("documents").some(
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
        .flatMap((key) => getDemoRecords(key))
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

    const values: Partial<DemoRecord> = { status };
    if (module.key === "projects") {
      const update: ProjectUpdate = {
        id: globalThis.crypto?.randomUUID?.() ?? `project-update-${Date.now()}`,
        type: "Progress",
        status,
        text: `Status changed to ${status}.`,
        createdAt: new Date().toISOString(),
      };
      values.scopeProgress = JSON.stringify([...readProjectUpdates(record), update]);
    }
    const updated = saveDemoRecord(module.key, values, record.id);
    toast.success(`Status changed to ${status}.`);
    return updated;
  }

  function archive() {
    if (!archiveTarget) return;
    if (!archiveReason.trim()) {
      toast.error("Enter a reason before archiving this record.");
      return;
    }
    archiveDemoRecord(
      module.key,
      archiveTarget.id,
      archiveMode === "archive",
      archiveReason.trim(),
    );
    toast.success(
      archiveMode === "archive"
        ? "Record archived in this browser."
        : "Record restored in this browser.",
    );
    setArchiveTarget(null);
  }

  if (module.key === "projects" && selectedProjectId) {
    return (
      <ProjectDetailPage
        project={selectedProject}
        focusComment={new URLSearchParams(searchStr).get("comment") === "1"}
        onBack={() => router.history.push("/projects")}
        onEdit={(project) => {
          setEditing(project);
          router.history.push("/projects");
        }}
        onStatusChange={changeRecordStatus}
        onOpenLinked={(key, recordId) => {
          const detailQuery = PAGE_DETAIL_MODULES.has(key)
            ? `?record=${encodeURIComponent(recordId)}&fromProject=${encodeURIComponent(selectedProjectId)}`
            : "";
          router.history.push(`/${key}${detailQuery}`);
        }}
      />
    );
  }

  if (selectedRecordId && PAGE_DETAIL_MODULES.has(module.key)) {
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
        onEdit={(record) => {
          setEditing(record);
          router.history.push(`/${module.key}`);
        }}
        onStatusChange={changeRecordStatus}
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
                onImport={(rows) => rows.forEach((row) => saveDemoRecord(module.key, row))}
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
          Local demo mode stores document metadata only. File content, preview, and secure downloads
          require a storage backend.
        </p>
      )}
      {module.action === "report" && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Summary label="Reporting currency" value="UGX" />
          <Summary label="Calendar year" value="01 Jan – 31 Dec" />
          <Summary label="Data status" value="Local demo sample" />
        </div>
      )}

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
                : (module.columns[0]?.key ?? "reference"),
          dir: module.action === "audit" ? "desc" : "asc",
        }}
        exportName={module.key}
        viewKey={`demo:${module.key}`}
        onRowClick={openRecord}
        emptyTitle={showArchived ? "No archived records" : `No ${module.title.toLowerCase()} yet`}
        emptyDescription={
          showArchived
            ? "Archived records will appear here."
            : "Create a record to get started in this local demo workspace."
        }
      />

      <RecordFormDialog
        module={module}
        record={editing}
        creating={creating}
        records={records}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false);
            setEditing(null);
          }
        }}
        onSave={(values) => {
          saveDemoRecord(
            module.key,
            values,
            editing?.id,
            String(values.reason ?? "").trim() || undefined,
          );
          toast.success(
            editing ? "Changes saved in this browser." : "Record added to the local demo.",
          );
          setCreating(false);
          setEditing(null);
        }}
      />

      <Dialog open={Boolean(details)} onOpenChange={(open) => !open && setDetails(null)}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1rem)] overflow-y-auto p-4 sm:max-w-2xl sm:p-6">
          <DialogHeader>
            <DialogTitle>{details?.title ?? "Record details"}</DialogTitle>
            <DialogDescription>
              {details?.reference || module.title} · Local demo record
            </DialogDescription>
          </DialogHeader>
          {details && (
            <div className="space-y-5">
              {module.action !== "approval" && module.statuses.length > 0 && !details.archived && (
                <RecordStatusControl
                  module={module}
                  record={details}
                  onStatusChange={(status) => {
                    const updated = changeRecordStatus(details, status);
                    if (updated) setDetails(updated);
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
                    <li key={`${event.at}-${index}`} className="border-l-2 border-border pl-3">
                      <p className="text-sm font-medium">
                        {event.action}
                        {"detail" in event && event.detail ? ` · ${event.detail}` : ""}
                        {"reason" in event && event.reason ? ` · ${event.reason}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {event.actor} · {formatDateTime(event.at)}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetails(null)}>
              Close
            </Button>
            {details && !details.archived && module.action !== "approval" && (
              <Button
                onClick={() => {
                  setEditing(details);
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

      <Dialog
        open={Boolean(decisionTarget)}
        onOpenChange={(open) => !open && setDecisionTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{decisionStatus}</DialogTitle>
            <DialogDescription>
              {decisionTarget?.reference} · A reason is required and saved to the local record
              history.
            </DialogDescription>
          </DialogHeader>
          <label className="space-y-1.5 text-sm font-medium">
            Decision reason <span className="text-primary">*</span>
            <Textarea
              value={decisionReason}
              onChange={(event) => setDecisionReason(event.target.value)}
              required
            />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecisionTarget(null)}>
              Cancel
            </Button>
            <Button onClick={decide}>{decisionStatus}</Button>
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
  module: DemoModule;
  record: DemoRecord;
  onStatusChange: (status: string) => DemoRecord | undefined;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="sr-only">Change status</span>
      <select
        aria-label="Change status"
        value={record.status}
        onChange={(event) => onStatusChange(event.target.value)}
        className="h-9 min-w-36 rounded-md border border-input bg-background px-3 text-sm font-medium shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
      >
        {[...new Set([record.status, ...module.statuses])].map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>
    </label>
  );
}

function RecordDetailPage({
  module,
  record,
  fromProjectId,
  onBack,
  onEdit,
  onStatusChange,
}: {
  module: DemoModule;
  record: DemoRecord | undefined;
  fromProjectId: string | null;
  onBack: () => void;
  onEdit: (record: DemoRecord) => void;
  onStatusChange: (record: DemoRecord, status: string) => DemoRecord | undefined;
}) {
  const transactionDocument =
    record && TRANSACTION_DOCUMENT_MODULES.has(module.key)
      ? createTransactionDocument(
          module.key,
          record,
          getDemoRecords("settings").find((setting) => setting.title === "Company name")
            ?.description || "Pureflex Systems Integration Ltd",
        )
      : null;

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
              {!record.archived && module.action !== "approval" && module.statuses.length > 0 && (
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
                  <ol className="max-h-[min(65vh,32rem)] space-y-3 overflow-y-auto p-4">
                    {[...record.history].reverse().map((event, index) => (
                      <li key={`${event.at}-${index}`} className="border-l-2 border-border pl-3">
                        <p className="text-sm font-medium">
                          {event.action}
                          {event.details ? ` · ${event.details}` : ""}
                          {event.reason ? ` · ${event.reason}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {event.actor} · {formatDateTime(event.at)}
                        </p>
                      </li>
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
          <DetailList
            items={module.fields.map((field) => ({
              key: field.key,
              label: field.label,
              value: formatRecordField(
                record,
                field,
                transactionDocument,
                module.key === "quotations",
              ),
            }))}
          />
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
  project,
  focusComment,
  onBack,
  onEdit,
  onStatusChange,
  onOpenLinked,
}: {
  project: DemoRecord | undefined;
  focusComment: boolean;
  onBack: () => void;
  onEdit: (project: DemoRecord) => void;
  onStatusChange: (record: DemoRecord, status: string) => DemoRecord | undefined;
  onOpenLinked: (moduleKey: string, recordId: string) => void;
}) {
  const [comment, setComment] = useState("");
  const [taggedUser, setTaggedUser] = useState("");
  const comments = useProjectComments(project?.id ?? "");
  const users = useDemoRecords("users").filter(
    (user) => !user.archived && user.status === "Active",
  );
  const linkedGroups = project ? projectLinkedGroups(project) : [];
  const projectFields = DEMO_MODULES.find((item) => item.key === "projects")?.fields ?? [];
  const projectUpdates = project ? readProjectUpdates(project) : [];
  const timeline = project
    ? [
        ...project.history.map((event) => ({
          action: event.action,
          actor: event.actor,
          at: event.at,
          detail: [event.details, event.reason].filter(Boolean).join(" · "),
        })),
        ...linkedGroups.flatMap((group) =>
          group.records.flatMap((record) =>
            record.history.map((event) => ({
              action: `${group.label}: ${event.action}`,
              actor: event.actor,
              at: event.at,
              detail: `${record.reference} · ${record.title}${event.reason ? ` · ${event.reason}` : ""}`,
            })),
          ),
        ),
      ].sort((a, b) => b.at.localeCompare(a.at))
    : [];

  const submitComment = () => {
    if (!project || !comment.trim()) return;
    addProjectComment(project.id, comment, taggedUser || undefined);
    setComment("");
    setTaggedUser("");
    toast.success("Comment added to the project in this browser.");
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
            : "This project may have been removed from the local demo data."
        }
        meta={
          project ? (
            <>
              {project.status && <StatusBadge label={project.status} tone="neutral" />}
              {!project.archived && (
                <RecordStatusControl
                  module={DEMO_MODULES.find((item) => item.key === "projects")!}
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
                  <ol className="max-h-[min(65vh,32rem)] space-y-3 overflow-y-auto p-4">
                    {timeline.map((event, index) => (
                      <li key={`${event.at}-${index}`} className="border-l-2 border-border pl-3">
                        <p className="text-sm font-medium">
                          {event.action}
                          {event.detail ? ` · ${event.detail}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {event.actor} · {formatDateTime(event.at)}
                        </p>
                      </li>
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
          <div className="min-w-0 space-y-5 xl:col-start-2 xl:row-start-1">
            <DetailList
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
          <aside className="min-w-0 xl:sticky xl:top-20 xl:col-start-1 xl:row-start-1">
            <section className="space-y-4 rounded-xl border border-primary/30 bg-primary-soft/40 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <MessageCircle className="size-5 text-primary" />
                    Project discussion
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Share updates at any stage. Comments are tagged with the current project status.
                  </p>
                </div>
                <StatusBadge label={project.status} tone="neutral" />
              </div>
              <ol className="max-h-[min(55vh,36rem)] space-y-3 overflow-y-auto">
                {comments.map((item) => (
                  <li key={item.id} className="rounded-lg border bg-card p-3">
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium">{item.actor}</span>
                      <span className="text-xs text-muted-foreground">
                        {item.stage} · {formatDateTime(item.createdAt)}
                      </span>
                    </div>
                    {item.taggedUser && (
                      <div className="mb-2">
                        <span
                          aria-label={`To ${item.taggedUser}`}
                          className="inline-flex items-center rounded-full border border-primary/40 bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow-sm"
                        >
                          To {item.taggedUser}
                        </span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap text-sm">{item.body}</p>
                  </li>
                ))}
                {!comments.length && (
                  <li className="rounded-lg border border-dashed bg-card/70 px-3 py-4 text-center text-sm text-muted-foreground">
                    No updates yet. Add the first project comment below.
                  </li>
                )}
              </ol>
              {!project.archived && (
                <div className="space-y-2">
                  <Textarea
                    autoFocus={focusComment}
                    aria-label="Project comment"
                    placeholder="Write a project update or comment…"
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    onKeyDown={(event) => {
                      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                        event.preventDefault();
                        submitComment();
                      }
                    }}
                  />
                  <label className="block space-y-1.5 text-sm font-medium">
                    Tag a user (optional)
                    <select
                      aria-label="Tag a user"
                      value={taggedUser}
                      onChange={(event) => setTaggedUser(event.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="">No user tagged</option>
                      {users.map((user) => (
                        <option key={user.id} value={user.title}>
                          {user.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">Tip: Ctrl + Enter to post</span>
                    <Button onClick={submitComment} disabled={!comment.trim()}>
                      <MessageCircle /> Add comment
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}

function RecordFormDialog({
  module,
  record,
  creating,
  records,
  onOpenChange,
  onSave,
}: {
  module: DemoModule;
  record: DemoRecord | null;
  creating: boolean;
  records: DemoRecord[];
  onOpenChange: (open: boolean) => void;
  onSave: (values: Partial<DemoRecord>) => void;
}) {
  const open = creating || Boolean(record);
  const projects = useDemoRecords("projects").filter((project) => !project.archived);
  const invoiceRecords = useDemoRecords("invoices");
  const invoices = useMemo(
    () => invoiceRecords.filter((invoice) => !invoice.archived),
    [invoiceRecords],
  );
  const sourceQuotations = useDemoRecords("quotations").filter((quotation) => !quotation.archived);
  const customerOrders = useDemoRecords("customer-orders").filter((order) => !order.archived);
  const users = useDemoRecords("users").filter(
    (user) => !user.archived && user.status === "Active",
  );
  const settings = useDemoRecords("settings");
  const [values, setValues] = useState<Partial<DemoRecord>>({});
  const [formError, setFormError] = useState("");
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
  const selectedInvoice = String(values.invoiceAllocation ?? "");
  const availableProjects = projects.filter(
    (project) => module.key !== "projects" || project.id !== record?.id,
  );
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
    ...(["projects", "invoices"].includes(module.key) &&
    values.quotation &&
    !sourceQuotations.some((quotation) => quotation.reference === values.quotation)
      ? [String(values.quotation)]
      : []),
  ];
  const quotationOptionLabels = Object.fromEntries([
    ...sourceQuotations.map((quotation) => [
      quotation.reference,
      `${quotation.reference} · ${quotation.title}`,
    ]),
    ...(["projects", "invoices"].includes(module.key) &&
    values.quotation &&
    !sourceQuotations.some((quotation) => quotation.reference === values.quotation)
      ? [[String(values.quotation), `${values.quotation} · unavailable`]]
      : []),
  ]);
  const customerOrderOptions = [
    ...customerOrders.map((order) => order.reference),
    ...(values.customerOrder &&
    !customerOrders.some((order) => order.reference === values.customerOrder)
      ? [String(values.customerOrder)]
      : []),
  ];
  const customerOrderOptionLabels = Object.fromEntries([
    ...customerOrders.map((order) => [order.reference, `${order.reference} · ${order.title}`]),
    ...(values.customerOrder &&
    !customerOrders.some((order) => order.reference === values.customerOrder)
      ? [[String(values.customerOrder), `${values.customerOrder} · unavailable`]]
      : []),
  ]);
  const responsibleUsers = [
    ...users.map((user) => user.title),
    ...(["projects", "quotations", "invoices", "payment-vouchers", "deliveries"].includes(
      module.key,
    ) &&
    values.owner &&
    !users.some((user) => user.title === values.owner)
      ? [String(values.owner)]
      : []),
  ];
  const responsibleUserOptionLabels = Object.fromEntries([
    ...users.map((user) => [user.title, user.title]),
    ...(["projects", "quotations", "invoices", "payment-vouchers", "deliveries"].includes(
      module.key,
    ) &&
    values.owner &&
    !users.some((user) => user.title === values.owner)
      ? [[String(values.owner), `${values.owner} · inactive / unlisted`]]
      : []),
  ]);
  useEffect(() => {
    if (!open) return;
    let initial: Partial<DemoRecord> = record
      ? {
          ...record,
          ...(module.key === "projects" && [record.title, record.reference].includes(record.project)
            ? { project: "" }
            : {}),
          ...(module.key === "quotations" && !record.validityDate && record.dueDate
            ? { validityDate: record.dueDate }
            : {}),
        }
      : {
          reference: nextReference(module, records),
          date: todayEAT(),
          currency: "UGX",
          status:
            module.key === "receipts"
              ? ""
              : module.key === "users"
                ? "Invitation pending"
                : (module.statuses[0] ?? "Draft"),
          owner: "Miriam Atim",
        };
    if (SETTINGS_RATE_MODULES.has(module.key)) {
      initial = {
        ...initial,
        exchangeRate: getExchangeRateToUGX(String(initial.currency || "UGX"), settings) ?? "",
      };
    }
    if (module.key === "projects") {
      initial = {
        ...initial,
        scopeProgress: JSON.stringify(record ? readProjectUpdates(record) : []),
      };
    }
    if (record && module.fields.some((field) => field.key === "lineItems")) {
      const existingLineItems = String(record.lineItems ?? "").trim();
      const parsedRows = readEditableLineItems(existingLineItems);
      const hasPricedItems = parsedRows.some(
        (item) => item.description.trim() && item.unitPrice.trim() !== "",
      );
      if (!hasPricedItems) {
        const legacyDescriptions = [
          ...parsedRows.map((item) => item.description),
          ...(module.key === "deliveries" && record.items ? [String(record.items)] : []),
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
              taxRate: "0",
            },
          ]),
        };
      }
    }
    if (module.key === "invoices" && initial.lineItems) {
      initial = {
        ...initial,
        outstandingBalance:
          lineItemsTotal(readEditableLineItems(String(initial.lineItems))) -
          Number(initial.amount || 0),
      };
    }
    if (module.key === "receipts" && initial.lineItems) {
      initial = {
        ...initial,
        amount: lineItemsTotal(readEditableLineItems(String(initial.lineItems))),
        outstandingBalance: receiptOutstandingBalance(
          String(initial.invoiceAllocation ?? ""),
          lineItemsTotal(readEditableLineItems(String(initial.lineItems))),
          invoices,
        ),
      };
    }
    setValues(initial);
    setFormError("");
  }, [open, record, module, records, settings, invoices]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    if (module.fields.some((field) => field.key === "lineItems")) {
      const items = readEditableLineItems(String(values.lineItems ?? ""));
      const enteredItems = items.filter(
        (item) =>
          item.description.trim() ||
          item.quantity !== "1" ||
          item.unitPrice !== "" ||
          item.taxRate !== "0",
      );
      if (
        !enteredItems.length ||
        enteredItems.some(
          (item) =>
            !item.description.trim() ||
            !item.quantity ||
            !item.unitPrice ||
            Number(item.quantity) <= 0 ||
            Number(item.unitPrice) < 0 ||
            Number(item.taxRate || 0) < 0,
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
        scopeProgress: String(values.scopeProgress ?? "[]"),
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
      const linkedNames = [record?.title, String(values.title ?? "")].filter(Boolean);
      const openDeliveries = getDemoRecords("deliveries").filter(
        (delivery) => linkedNames.includes(delivery.project) && delivery.status !== "Delivered",
      );
      const hasHandoverEvidence = getDemoRecords("documents").some(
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
        .flatMap((key) => getDemoRecords(key))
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
    const hasLineItems = module.fields.some((field) => field.key === "lineItems");
    const total =
      hasLineItems && module.key !== "invoices"
        ? lineItemsTotal(readEditableLineItems(String(values.lineItems ?? "")))
        : Number(values.amount || 0);
    onSave({
      ...values,
      ...(module.key === "receipts" ? { status: "" } : {}),
      ...(hasLineItems ? { amount: total } : {}),
      ...(SETTINGS_RATE_MODULES.has(module.key) ? { exchangeRate: settingsRate } : {}),
      ...(module.key === "invoices"
        ? {
            outstandingBalance:
              lineItemsTotal(readEditableLineItems(String(values.lineItems ?? ""))) -
              Number(values.amount || 0),
          }
        : {}),
      ...(module.key === "receipts"
        ? {
            outstandingBalance: receiptOutstandingBalance(
              String(values.invoiceAllocation ?? ""),
              total,
              invoices,
            ),
          }
        : {}),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {record ? "Edit record" : `New ${module.title.toLowerCase().replace(/s$/, "")}`}
          </DialogTitle>
          <DialogDescription>
            Changes are saved to this browser only. No backend request is made.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {formError && (
            <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-primary">
              {formError}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {module.fields
              .filter(
                (field) =>
                  (creating || field.key !== "status") &&
                  !(
                    module.key === "receipts" &&
                    creating &&
                    ["amount", "status", "dueDate"].includes(field.key)
                  ),
              )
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
                ) : field.key === "lineItems" ? (
                  <LineItemsField
                    key={field.key}
                    value={String(values.lineItems ?? "")}
                    currency={String(values.currency ?? "UGX")}
                    onChange={(lineItems, total) =>
                      setValues((previous) => ({
                        ...previous,
                        lineItems,
                        ...(module.key === "invoices" ? {} : { amount: total }),
                        ...(module.key === "receipts"
                          ? {
                              outstandingBalance: receiptOutstandingBalance(
                                String(previous.invoiceAllocation ?? ""),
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
                      field.key === "project"
                        ? {
                            ...field,
                            type: "select",
                            label: "Related project (optional)",
                          }
                        : field
                    }
                    value={values[field.key]}
                    options={
                      field.key === "status"
                        ? module.statuses
                        : field.key === "project"
                          ? projectOptions
                          : ["projects", "invoices"].includes(module.key) &&
                              field.key === "quotation"
                            ? quotationOptions
                            : module.key === "invoices" && field.key === "customerOrder"
                              ? customerOrderOptions
                              : module.key === "receipts" && field.key === "invoiceAllocation"
                                ? invoiceOptions
                                : [
                                      "projects",
                                      "quotations",
                                      "invoices",
                                      "payment-vouchers",
                                      "deliveries",
                                    ].includes(module.key) && field.key === "owner"
                                  ? responsibleUsers
                                  : field.options
                    }
                    optionLabels={
                      field.key === "project"
                        ? projectOptionLabels
                        : ["projects", "invoices"].includes(module.key) && field.key === "quotation"
                          ? quotationOptionLabels
                          : module.key === "invoices" && field.key === "customerOrder"
                            ? customerOrderOptionLabels
                            : module.key === "receipts" && field.key === "invoiceAllocation"
                              ? invoiceOptionLabels
                              : [
                                    "projects",
                                    "quotations",
                                    "invoices",
                                    "payment-vouchers",
                                    "deliveries",
                                  ].includes(module.key) && field.key === "owner"
                                ? responsibleUserOptionLabels
                                : undefined
                    }
                    disabled={field.key === "reference" && creating}
                    onChange={(value) =>
                      setValues((previous) => {
                        if (field.key === "currency" && SETTINGS_RATE_MODULES.has(module.key)) {
                          return {
                            ...previous,
                            currency: value,
                            exchangeRate: getExchangeRateToUGX(String(value), settings) ?? "",
                          };
                        }
                        if (field.key === "project") {
                          const selected = projects.find((project) => project.title === value);
                          return {
                            ...previous,
                            project: value,
                            ...(module.key === "receipts"
                              ? { invoiceAllocation: "", outstandingBalance: "" }
                              : {}),
                            ...(selected && customerProjectModules.has(module.key)
                              ? { counterparty: selected.counterparty }
                              : {}),
                          };
                        }
                        if (module.key === "receipts" && field.key === "counterparty") {
                          return {
                            ...previous,
                            counterparty: value,
                            invoiceAllocation: "",
                            outstandingBalance: "",
                          };
                        }
                        if (module.key === "receipts" && field.key === "invoiceAllocation") {
                          const invoice = invoices.find((item) => item.reference === value);
                          return {
                            ...previous,
                            invoiceAllocation: value,
                            ...(invoice
                              ? {
                                  project: invoice.project,
                                  counterparty: invoice.counterparty,
                                  currency: invoice.currency,
                                  amount: lineItemsTotal(
                                    readEditableLineItems(String(previous.lineItems ?? "")),
                                  ),
                                  outstandingBalance: receiptOutstandingBalance(
                                    value,
                                    lineItemsTotal(
                                      readEditableLineItems(String(previous.lineItems ?? "")),
                                    ),
                                    invoices,
                                  ),
                                }
                              : { outstandingBalance: "" }),
                          };
                        }
                        if (module.key === "invoices" && field.key === "quotation") {
                          const quotation = sourceQuotations.find(
                            (candidate) => candidate.reference === value,
                          );
                          if (!quotation) return { ...previous, quotation: value };
                          const lineItems =
                            String(quotation.lineItems ?? "").trim() ||
                            JSON.stringify([
                              {
                                description: quotation.title,
                                quantity: "1",
                                unitPrice: String(quotation.amount || 0),
                                taxRate: "0",
                              },
                            ]);
                          const amount = lineItemsTotal(readEditableLineItems(lineItems));
                          return {
                            ...previous,
                            quotation: value,
                            title: String(previous.title ?? "").trim() || quotation.title,
                            project: quotation.project,
                            counterparty: quotation.counterparty,
                            currency: quotation.currency,
                            exchangeRate: getExchangeRateToUGX(quotation.currency, settings) ?? "",
                            lineItems,
                            amount,
                            outstandingBalance:
                              lineItemsTotal(readEditableLineItems(lineItems)) -
                              Number(amount || 0),
                          };
                        }
                        if (module.key === "projects" && field.key === "quotation") {
                          const quotation = sourceQuotations.find(
                            (candidate) => candidate.reference === value,
                          );
                          if (!quotation) return { ...previous, quotation: value };
                          const lineItems = String(quotation.lineItems ?? "").trim();
                          const quotedTotal = lineItems
                            ? lineItemsTotal(readEditableLineItems(lineItems))
                            : Number(quotation.amount || 0);
                          return {
                            ...previous,
                            quotation: value,
                            amount: quotedTotal,
                            currency: quotation.currency || previous.currency || "UGX",
                          };
                        }
                        if (module.key === "invoices" && field.key === "amount") {
                          return {
                            ...previous,
                            amount: value,
                            outstandingBalance:
                              lineItemsTotal(
                                readEditableLineItems(String(previous.lineItems ?? "")),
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
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{record ? "Save changes" : "Create record"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function readProjectUpdates(project: Partial<DemoRecord>): ProjectUpdate[] {
  const value = project.scopeProgress;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed: unknown = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.flatMap((entry): ProjectUpdate[] => {
          if (!entry || typeof entry !== "object") return [];
          const update = entry as Record<string, unknown>;
          if (
            (update.type !== "Scope" && update.type !== "Progress") ||
            typeof update.text !== "string"
          ) {
            return [];
          }
          return [
            {
              id: String(update.id ?? `${update.createdAt}-${update.type}`),
              type: update.type,
              status: String(update.status ?? project.status ?? ""),
              text: update.text,
              createdAt: String(update.createdAt ?? project.date ?? todayEAT()),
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
          <select
            value={type}
            onChange={(event) => setType(event.target.value as ProjectUpdate["type"])}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="Scope">Scope change</option>
            <option value="Progress">Progress update</option>
          </select>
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

type EditableLineItem = {
  description: string;
  quantity: string;
  unitPrice: string;
  taxRate: string;
};

function readEditableLineItems(value: string): EditableLineItem[] {
  if (!value.trim()) return [{ description: "", quantity: "1", unitPrice: "", taxRate: "0" }];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      const rows = parsed.flatMap((entry): EditableLineItem[] => {
        if (!entry || typeof entry !== "object") return [];
        const line = entry as Record<string, unknown>;
        return [
          {
            description: String(line.description ?? ""),
            quantity: String(line.quantity ?? "1"),
            unitPrice: String(line.unitPrice ?? ""),
            taxRate: String(line.taxRate ?? line.tax ?? "0"),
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
      const [description, quantity = "1", unitPrice = "", taxRate = "0"] = line
        .split("|")
        .map((part) => part.trim());
      return { description, quantity, unitPrice, taxRate };
    });
}

function lineItemsTotal(rows: EditableLineItem[]) {
  return rows.reduce((sum, row) => {
    const quantity = Number(row.quantity);
    const unitPrice = Number(row.unitPrice);
    const taxRate = Number(row.taxRate || 0);
    if (
      !row.description.trim() ||
      !Number.isFinite(quantity) ||
      !Number.isFinite(unitPrice) ||
      !Number.isFinite(taxRate)
    ) {
      return sum;
    }
    return sum + quantity * unitPrice * (1 + taxRate / 100);
  }, 0);
}

function receiptOutstandingBalance(
  invoiceReference: string,
  receiptTotal: number,
  invoices: DemoRecord[],
): number | "" {
  const invoice = invoices.find((item) => item.reference === invoiceReference);
  if (!invoice) return "";
  return calculateReceiptOutstandingBalance(invoice, receiptTotal);
}

function LineItemsField({
  value,
  currency,
  onChange,
}: {
  value: string;
  currency: string;
  onChange: (value: string, total: number) => void;
}) {
  const rows = readEditableLineItems(value);
  const updateRows = (next: EditableLineItem[]) => {
    onChange(JSON.stringify(next), lineItemsTotal(next));
  };
  const subtotal = rows.reduce((sum, row) => {
    const quantity = Number(row.quantity);
    const unitPrice = Number(row.unitPrice);
    return row.description.trim() && Number.isFinite(quantity) && Number.isFinite(unitPrice)
      ? sum + quantity * unitPrice
      : sum;
  }, 0);
  const total = lineItemsTotal(rows);

  return (
    <section className="space-y-3 sm:col-span-2" aria-label="Line items">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Line items</h3>
          <p className="text-xs text-muted-foreground">
            Enter one item per row. Tax is a percentage and is included in the total.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            updateRows([...rows, { description: "", quantity: "1", unitPrice: "", taxRate: "0" }])
          }
        >
          <Plus /> Add line item
        </Button>
      </div>
      <div className="space-y-3">
        {rows.map((row, index) => (
          <div key={index} className="rounded-lg border bg-muted/20 p-3">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Item {String(index + 1).padStart(2, "0")}
              </span>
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
            <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(5rem,0.7fr)_minmax(8rem,1fr)_minmax(6rem,0.7fr)]">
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
                  value={row.unitPrice}
                  onChange={(event) =>
                    updateRows(
                      rows.map((item, rowIndex) =>
                        rowIndex === index ? { ...item, unitPrice: event.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              <label className="space-y-1.5 text-sm font-medium">
                Tax (%)
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={row.taxRate}
                  onChange={(event) =>
                    updateRows(
                      rows.map((item, rowIndex) =>
                        rowIndex === index ? { ...item, taxRate: event.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
            </div>
            <p className="mt-2 text-right text-xs text-muted-foreground">
              Line total:{" "}
              <span className="font-semibold text-foreground">
                {formatMoney(
                  (Number(row.quantity) || 0) *
                    (Number(row.unitPrice) || 0) *
                    (1 + (Number(row.taxRate) || 0) / 100),
                  currency,
                )}
              </span>
            </p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 rounded-lg border bg-card px-4 py-3 text-sm">
        <span className="text-muted-foreground">
          Subtotal <b className="ml-1 text-foreground">{formatMoney(subtotal, currency)}</b>
        </span>
        <span className="font-semibold">
          Total incl. tax <b className="ml-1">{formatMoney(total, currency)}</b>
        </span>
      </div>
    </section>
  );
}

function FieldControl({
  field,
  value,
  options,
  optionLabels,
  disabled,
  onChange,
}: {
  field: DemoField;
  value: DemoRecord[keyof DemoRecord] | undefined;
  options?: string[];
  optionLabels?: Record<string, string>;
  disabled?: boolean;
  onChange: (value: string | number | boolean) => void;
}) {
  const id = `record-${field.key}`;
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
      ) : field.type === "select" ? (
        <select
          id={id}
          value={String(value ?? "")}
          onChange={(event) => onChange(event.target.value)}
          required={field.required}
          disabled={disabled}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          <option value="">Select…</option>
          {(options ?? []).map((option) => (
            <option key={option} value={option}>
              {optionLabels?.[option] ?? option}
            </option>
          ))}
        </select>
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
        <Input
          id={id}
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
      )}
    </label>
  );
}

function renderCell(record: DemoRecord, key: keyof DemoRecord) {
  const value = record[key];
  if (key === "status") {
    const status = String(value);
    const tone = /paid|approved|complete|delivered|resolved|active|read|accepted|allocated/i.test(
      status,
    )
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

function sortableValue(value: DemoRecord[keyof DemoRecord]) {
  return typeof value === "string" || typeof value === "number" ? value : null;
}

function csvValue(record: DemoRecord, key: keyof DemoRecord) {
  const value = record[key];
  return key === "amount"
    ? `${record.currency} ${String(value)}`
    : key === "date" || key === "dueDate" || key === "validityDate"
      ? formatDate(String(value ?? ""))
      : typeof value === "string" || typeof value === "number"
        ? value
        : "";
}

function nextReference(module: DemoModule, records: DemoRecord[]) {
  const year = new Date().getFullYear();
  const sequence = records.reduce((next, record) => {
    const match = record.reference.match(new RegExp(`^${module.referencePrefix}-${year}-(\\d+)$`));
    return match ? Math.max(next, Number(match[1]) + 1) : next;
  }, 1);
  return `${module.referencePrefix}-${year}-${String(sequence).padStart(3, "0")}`;
}

function projectLinkedGroups(project: DemoRecord) {
  const definitions = [
    { key: "issues", label: "Project issues" },
    { key: "quotations", label: "Quotations" },
    { key: "customer-orders", label: "Customer purchase orders" },
    { key: "invoices", label: "Customer invoices" },
    { key: "supplier-invoices", label: "Supplier invoices" },
    { key: "lpos", label: "Supplier LPOs" },
    { key: "payment-vouchers", label: "Payment vouchers" },
    { key: "deliveries", label: "Delivery notes" },
    { key: "documents", label: "Documents" },
  ];
  return definitions.map((definition) => ({
    ...definition,
    records: getDemoRecords(definition.key).filter(
      (record) =>
        record.project === project.title ||
        record.project === project.reference ||
        record.counterparty === project.title ||
        (definition.key === "documents" &&
          (record.counterparty.includes(project.title) ||
            record.counterparty.includes(project.reference))),
    ),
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

function DetailList({ items }: { items: { key?: string; label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y rounded-md border bg-card px-4">
      {items.map((item) => (
        <div
          key={item.key ?? item.label}
          className="grid min-w-0 gap-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4"
        >
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 break-words whitespace-pre-wrap text-sm font-medium">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function formatRecordField(
  record: DemoRecord,
  field: DemoField,
  transactionDocument: TransactionDocumentModel | null,
  showLineItemTotal: boolean,
): ReactNode {
  if (field.key === "lineItems" && transactionDocument) {
    return (
      <LineItemsDisplay
        lines={transactionDocument.lines}
        currency={String(record.currency || "UGX")}
        showTotal={showLineItemTotal}
      />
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
