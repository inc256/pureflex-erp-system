import { afterEach, describe, expect, it, vi } from "vitest";
import { saveSqliteSnapshot } from "@/lib/sqlite.functions";
import {
  ERP_MODULES,
  addProjectComment,
  archiveRecord,
  calculateReceiptOutstandingBalance,
  closeOverdueProjects,
  deleteRecord,
  generateNextReference,
  getRecords,
  getExchangeRateToUGX,
  getProjectComments,
  getDefaultCurrency,
  getDefaultQuotationVatRate,
  flushSqliteWrites,
  hydrateSqliteStore,
  isValidReferenceFormat,
  resetRecordStore,
  saveRecord,
} from "@/lib/record-store";

vi.mock("@/lib/sqlite.functions", () => ({
  saveSqliteSnapshot: vi.fn(),
}));

describe("SQLite-backed ERP records", () => {
  afterEach(() => {
    vi.mocked(saveSqliteSnapshot).mockReset();
    resetRecordStore();
  });

  it("seeds required settings defaults and preserves customized values", async () => {
    vi.mocked(saveSqliteSnapshot).mockResolvedValue({ ok: true });
    hydrateSqliteStore({ recordsByModule: {}, projectCommentsById: {} });

    let settings = getRecords("settings");
    expect(settings.some((setting) => setting.title === "Company name")).toBe(true);
    expect(settings.some((setting) => setting.title === "TIN")).toBe(true);
    expect(settings.some((setting) => setting.title === "Bank account name")).toBe(true);
    expect(getDefaultCurrency(settings)).toBe("UGX");
    expect(getDefaultQuotationVatRate(settings)).toBe(18);
    for (const module of ERP_MODULES) {
      expect(
        settings.some(
          (setting) =>
            setting.title === `Reference format · ${module.key}` &&
            setting.description === "{PREFIX}-{YYYY}-{SEQ}",
        ),
      ).toBe(true);
    }
    await flushSqliteWrites();
    expect(saveSqliteSnapshot).toHaveBeenCalledTimes(1);

    const companyName = settings.find((setting) => setting.title === "Company name");
    if (!companyName) throw new Error("The default company-name setting was not created.");
    saveRecord("settings", { description: "Custom company name" }, companyName.id);
    await flushSqliteWrites();
    settings = getRecords("settings");
    hydrateSqliteStore({ recordsByModule: { settings }, projectCommentsById: {} });

    expect(
      getRecords("settings").filter((setting) => setting.title === "Company name"),
    ).toHaveLength(1);
    expect(
      getRecords("settings").find((setting) => setting.title === "Company name")?.description,
    ).toBe("Custom company name");
    await flushSqliteWrites();
  });

  it("reports failed SQLite writes when the save is flushed", async () => {
    const persistenceError = new Error("SQLite is unavailable.");
    vi.mocked(saveSqliteSnapshot).mockResolvedValue({ ok: true });
    hydrateSqliteStore({ recordsByModule: {}, projectCommentsById: {} });
    await flushSqliteWrites();
    vi.mocked(saveSqliteSnapshot).mockRejectedValueOnce(persistenceError);

    saveRecord("users", { reference: "USR-2026-001", title: "Test User", status: "Active" });

    await expect(flushSqliteWrites()).rejects.toBe(persistenceError);
  });

  it("provides a local UI module for every sidebar destination", () => {
    const keys = new Set(ERP_MODULES.map((module) => module.key));
    expect(keys.size).toBeGreaterThanOrEqual(20);
    expect(keys.has("projects")).toBe(true);
    expect(keys.has("payment-vouchers")).toBe(true);
    expect(keys.has("users")).toBe(true);
    expect(keys.has("approvals")).toBe(false);
  });

  it("generates references from per-module templates configured in Settings", () => {
    const projectModule = ERP_MODULES.find((item) => item.key === "projects");
    if (!projectModule) throw new Error("Project module is unavailable.");
    const existing = saveRecord("projects", {
      reference: "PRJ-2026-007",
      title: "Existing project",
      status: "Planning",
    });
    const settings = [
      saveRecord("settings", {
        title: "Reference format · projects",
        description: "{PREFIX}-{YYYY}-{SEQ}",
        status: "Active",
      }),
    ];
    for (const key of [
      "receipts",
      "payment-vouchers",
      "supplier-invoices",
      "deliveries",
      "documents",
    ]) {
      const module = ERP_MODULES.find((item) => item.key === key);
      if (!module) throw new Error(`Missing ${key} module test fixture.`);
      expect(generateNextReference(module, [], [], 2026)).toBe(
        `${module.referencePrefix}-2026-001`,
      );
    }

    const generated = generateNextReference(projectModule, [existing], settings, 2026);
    expect(generated).toBe("PRJ-2026-008");
    expect(isValidReferenceFormat("{PREFIX}/{YYYY}/{SEQ}")).toBe(true);
    expect(isValidReferenceFormat("PRJ-{SEQ}")).toBe(false);
    expect(() =>
      generateNextReference(
        projectModule,
        [],
        settings.map((item) =>
          item.title === "Reference format · projects" ? { ...item, description: "bad" } : item,
        ),
        2026,
      ),
    ).toThrow(/must contain/);
  });

  it("provides editable registers for each administration module", () => {
    const users = ERP_MODULES.find((module) => module.key === "users");
    const settings = ERP_MODULES.find((module) => module.key === "settings");
    const audit = ERP_MODULES.find((module) => module.key === "audit");

    expect(users?.fields.some((field) => field.key === "category" && field.required)).toBe(true);
    expect(
      users?.fields.some((field) =>
        ["department", "responsibilities", "permissions"].includes(field.key),
      ),
    ).toBe(false);
    expect(
      settings?.fields.some((field) => field.key === "category" && field.options?.length),
    ).toBe(true);
    const customers = ERP_MODULES.find((module) => module.key === "customers");
    expect(
      ["location", "counterparty", "owner"].every((key) =>
        customers?.fields.some((field) => field.key === key && field.required),
      ),
    ).toBe(true);
    const quotations = ERP_MODULES.find((module) => module.key === "quotations");
    expect(
      ["attentionName", "recipientLocation", "recipientContact", "recipientEmail"].every((key) =>
        quotations?.fields.some((field) => field.key === key && field.required),
      ),
    ).toBe(true);
    expect(audit?.action).toBe("audit");
    expect(audit?.fields.some((field) => field.key === "description")).toBe(true);
    expect(
      settings?.fields.some((field) => field.key === "description" && field.type === "textarea"),
    ).toBe(true);
  });

  it("tracks record edits and audit events in the active store", () => {
    resetRecordStore();
    const created = saveRecord("projects", {
      reference: "PRJ-2026-999",
      title: "SQLite test project",
      status: "Planning",
      dueDate: "2026-12-31",
    });

    expect(getRecords("projects").some((record) => record.id === created.id)).toBe(true);
    expect(getRecords("audit").some((record) => record.counterparty === created.reference)).toBe(
      true,
    );

    archiveRecord("projects", created.id, true, "Test archive");
    expect(getRecords("projects").find((record) => record.id === created.id)?.archived).toBe(true);
  });

  it("deletes quotations and records the deletion in audit history", () => {
    resetRecordStore();
    const quotation = saveRecord("quotations", {
      reference: "QUO-2026-999",
      title: "Quotation to delete",
      status: "Draft",
    });

    expect(deleteRecord("quotations", quotation.id)).toBe(true);
    expect(getRecords("quotations").some((record) => record.id === quotation.id)).toBe(false);
    expect(
      getRecords("audit").some(
        (record) => record.counterparty === quotation.reference && record["category"] === "Deleted",
      ),
    ).toBe(true);
    expect(deleteRecord("quotations", quotation.id)).toBe(false);
  });

  it("closes active projects when their deadline is reached", () => {
    resetRecordStore();
    const overdue = saveRecord("projects", {
      reference: "PRJ-2026-997",
      title: "Overdue project",
      status: "In progress",
      dueDate: "2026-10-29",
    });
    const completed = saveRecord("projects", {
      reference: "PRJ-2026-996",
      title: "Completed project",
      status: "Completed",
      dueDate: "2026-10-28",
    });
    const future = saveRecord("projects", {
      reference: "PRJ-2026-995",
      title: "Future project",
      status: "Planning",
      dueDate: "2026-10-30",
    });

    expect(closeOverdueProjects("2026-10-29").map((project) => project.id)).toContain(overdue.id);
    expect(getRecords("projects").find((project) => project.id === overdue.id)?.status).toBe(
      "Closed",
    );
    expect(getRecords("projects").find((project) => project.id === completed.id)?.status).toBe(
      "Completed",
    );
    expect(getRecords("projects").find((project) => project.id === future.id)?.status).toBe(
      "Planning",
    );
    expect(ERP_MODULES.find((module) => module.key === "projects")?.statuses).toContain("Closed");
  });

  it("keeps project comments with the stage where they were posted", () => {
    resetRecordStore();
    const project = saveRecord("projects", {
      reference: "PRJ-2026-981",
      title: "Comment test project",
      status: "Planning",
    });
    const activeUser = saveRecord("users", { title: "Test User", status: "Active" });

    const comment = addProjectComment(project.id, "Installation is underway.", activeUser?.title);

    expect(comment.stage).toBe(project.status);
    expect(comment.taggedUser).toBe(activeUser?.title);
    expect(getProjectComments(project.id)).toEqual([comment]);
    expect(getRecords("audit").some((record) => record.category === "Project comment added")).toBe(
      true,
    );
    expect(() => addProjectComment(project.id, "   ")).toThrow(
      "A project comment cannot be empty.",
    );
    expect(() => addProjectComment(project.id, "Needs review.", "Unknown User")).toThrow(
      "Choose an active user to tag in the project comment.",
    );
  });

  it("allows project comments to tag linked receipts, invoices and files", () => {
    resetRecordStore();
    const project = saveRecord("projects", {
      reference: "PRJ-2026-980",
      title: "Linked comment project",
      status: "Planning",
    });
    const invoice = saveRecord("invoices", {
      reference: "INV-2026-980",
      title: "Project invoice",
      project: project.title,
      status: "Unpaid",
    });
    const receipt = saveRecord("receipts", {
      reference: "RCT-2026-980",
      title: "Project receipt",
      project: project.title,
    });
    const file = saveRecord("documents", {
      reference: "DOC-2026-998",
      title: "Installation photos",
      counterparty: `${project.reference} · ${project.title}`,
      project: "",
      status: "Available",
    });

    const comment = addProjectComment(project.id, "Review these records.", undefined, [
      { moduleKey: "invoices", recordId: invoice.id },
      { moduleKey: "receipts", recordId: receipt.id },
      { moduleKey: "documents", recordId: file.id },
    ]);

    expect(comment.linkedRecords).toEqual([
      {
        moduleKey: "invoices",
        moduleLabel: "Customer invoice",
        recordId: invoice.id,
        reference: invoice.reference,
        title: invoice.title,
      },
      {
        moduleKey: "receipts",
        moduleLabel: "Receipt",
        recordId: receipt.id,
        reference: receipt.reference,
        title: receipt.title,
      },
      {
        moduleKey: "documents",
        moduleLabel: "File",
        recordId: file.id,
        reference: file.reference,
        title: file.title,
      },
    ]);
    expect(() =>
      addProjectComment(project.id, "Invalid tag.", undefined, [
        { moduleKey: "users", recordId: "unsupported-user" },
      ]),
    ).toThrow("Choose a supported project-related record to tag.");
  });

  it("requires a validity date for quotations while keeping project links optional", () => {
    const quotation = ERP_MODULES.find((module) => module.key === "quotations");
    const validityDate = quotation?.fields.find((field) => field.key === "validityDate");
    const exchangeRate = quotation?.fields.find((field) => field.key === "exchangeRate");

    expect(validityDate).toMatchObject({ label: "Valid until", type: "date", required: true });
    expect(exchangeRate?.type).toBe("readonly");
    expect(quotation?.fields.some((field) => ["amount", "category"].includes(field.key))).toBe(
      false,
    );
    expect(quotation?.fields.find((field) => field.key === "project")?.required).not.toBe(true);
    expect(quotation?.fields.find((field) => field.key === "project")?.type).toBe("select");
    expect(quotation?.fields.find((field) => field.key === "owner")).toMatchObject({
      type: "select",
      label: "Responsible person",
    });
    expect(quotation?.columns.some((column) => column.key === "validityDate")).toBe(true);
    expect(getExchangeRateToUGX("UGX")).toBe(1);
    expect(
      getExchangeRateToUGX("USD", [
        saveRecord("settings", {
          title: "Exchange rate (USD to UGX)",
          description: "3750",
          status: "Active",
        }),
      ]),
    ).toBe(3750);
    expect(getExchangeRateToUGX("EUR")).toBeUndefined();

    const standaloneQuotation = saveRecord("quotations", {
      reference: "QUO-2026-998",
      title: "Standalone quote",
      date: "2026-10-25",
      validityDate: "2026-11-25",
      status: "Draft",
    });

    expect(standaloneQuotation.project).toBe("");
  });

  it("names and exposes the user register as User Management", () => {
    const users = ERP_MODULES.find((module) => module.key === "users");
    expect(users?.title).toBe("User Management");
  });

  it("requires a generated project reference number", () => {
    const project = ERP_MODULES.find((module) => module.key === "projects");

    expect(project?.fields.find((field) => field.key === "reference")).toMatchObject({
      label: "Project reference",
      required: true,
    });
    expect(project?.fields.find((field) => field.key === "project")?.type).toBe("select");
    expect(project?.fields.find((field) => field.key === "quotation")).toMatchObject({
      label: "Related quotation (optional)",
      type: "select",
    });
    expect(project?.fields.find((field) => field.key === "quotation")?.required).not.toBe(true);
    expect(project?.fields.find((field) => field.key === "owner")).toMatchObject({
      type: "select",
      required: true,
    });
    expect(project?.fields.find((field) => field.key === "scopeProgress")).toMatchObject({
      type: "projectUpdates",
    });
    expect(project?.fields.find((field) => field.key === "scopeProgress")?.required).not.toBe(true);
    expect(
      project?.fields.some((field) =>
        ["category", "description", "actualCosts", "purchaseCommitments"].includes(field.key),
      ),
    ).toBe(false);
    expect(
      ERP_MODULES.find((module) => module.key === "quotations")?.fields.some((field) =>
        /revision reason/i.test(field.label),
      ),
    ).toBe(false);
    expect(ERP_MODULES.find((module) => module.key === "quotations")?.fields).toContainEqual(
      expect.objectContaining({ key: "procurementReference", label: "Proc. Ref. No." }),
    );
  });

  it("uses repeatable line items for applicable transaction documents", () => {
    const itemizedModules = [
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
    ];

    for (const key of itemizedModules) {
      const fields = ERP_MODULES.find((module) => module.key === key)?.fields;
      expect(fields).toContainEqual(expect.objectContaining({ key: "lineItems", required: true }));
      expect(fields).toContainEqual(expect.objectContaining({ key: "taxRate" }));
    }
  });

  it("configures transaction dropdowns, settings-backed rates, and item-derived LPO and delivery totals", () => {
    const module = (key: string) => ERP_MODULES.find((item) => item.key === key);
    const invoices = module("invoices");
    const receipts = module("receipts");
    const lpos = module("lpos");
    const vouchers = module("payment-vouchers");
    const deliveries = module("deliveries");

    for (const item of [invoices]) {
      expect(item?.fields.find((field) => field.key === "exchangeRate")?.type).toBe("readonly");
    }
    expect(vouchers?.fields.some((field) => field.key === "exchangeRate")).toBe(false);
    expect(receipts?.fields.some((field) => field.key === "exchangeRate")).toBe(false);
    expect(lpos?.fields.some((field) => field.key === "exchangeRate")).toBe(false);
    expect(receipts?.statuses).toEqual([]);
    expect(receipts?.columns.some((column) => column.key === "status")).toBe(false);
    for (const item of [invoices, receipts, lpos, vouchers, deliveries]) {
      expect(item?.fields.some((field) => field.key === "category")).toBe(false);
    }
    expect(invoices?.fields.some((field) => field.key === "quotation")).toBe(false);
    expect(invoices?.fields.find((field) => field.key === "owner")).toMatchObject({
      label: "Responsible person",
      type: "select",
    });
    expect(invoices?.fields.find((field) => field.key === "useDigitalSignature")).toMatchObject({
      label: "Use digital signature",
      type: "checkbox",
    });
    expect(lpos?.fields.find((field) => field.key === "owner")).toMatchObject({
      label: "Authorised by",
      type: "select",
    });
    expect(lpos?.fields.find((field) => field.key === "useDigitalSignature")?.type).toBe(
      "checkbox",
    );
    for (const item of [vouchers, deliveries]) {
      expect(item?.fields.find((field) => field.key === "owner")).toMatchObject({
        label: "Responsible person",
        type: "select",
      });
      expect(item?.fields.some((field) => field.key === "severity")).toBe(false);
    }
    expect(deliveries?.fields.find((field) => field.key === "useDigitalSignature")?.type).toBe(
      "checkbox",
    );
    for (const key of [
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
    ]) {
      expect(
        ERP_MODULES.find((item) => item.key === key)?.fields.find(
          (field) => field.key === "useDigitalSignature",
        ),
      ).toMatchObject({ label: "Use digital signature", type: "checkbox" });
    }
    expect(invoices?.fields.find((field) => field.key === "outstandingBalance")?.type).toBe(
      "readonly",
    );
    expect(
      ERP_MODULES.find((item) => item.key === "users")?.fields.find(
        (field) => field.key === "digitalSignature",
      )?.type,
    ).toBe("signature");
    expect(receipts?.fields.find((field) => field.key === "invoiceAllocation")).toMatchObject({
      label: "Related invoice",
      type: "select",
    });
    expect(receipts?.fields.find((field) => field.key === "outstandingBalance")).toMatchObject({
      label: "Outstanding balance",
      type: "readonly",
    });
    expect(
      receipts?.fields.some((field) =>
        [
          "amount",
          "status",
          "dueDate",
          "exchangeRate",
          "allocatedAmount",
          "withholdingTax",
          "actualCashReceived",
          "severity",
          "unallocatedAmount",
        ].includes(field.key),
      ),
    ).toBe(false);
    for (const item of [receipts, vouchers]) {
      expect(item?.fields.find((field) => field.key === "paymentMethod")).toMatchObject({
        type: "select",
        options: expect.arrayContaining(["Bank transfer", "Mobile money", "Cash"]),
      });
    }
    for (const item of [lpos, deliveries]) {
      expect(item?.fields.some((field) => field.key === "amount")).toBe(false);
      expect(item?.fields.some((field) => field.key === "lineItems")).toBe(true);
    }
    expect(lpos?.fields.some((field) => field.key === "severity")).toBe(false);
    expect(lpos?.fields.find((field) => field.key === "owner")).toMatchObject({
      type: "select",
      label: "Authorised by",
    });
  });

  it("supports project procurement references and selecting an LPO or PO on invoices and deliveries", () => {
    resetRecordStore();
    const module = (key: string) => ERP_MODULES.find((item) => item.key === key);
    const projects = module("projects");
    const invoices = module("invoices");
    const deliveries = module("deliveries");
    const lpos = module("lpos");

    expect(projects?.fields).toContainEqual(
      expect.objectContaining({ key: "procurementReference", label: "Proc. Ref. No." }),
    );
    expect(invoices?.fields.some((field) => field.key === "quotation")).toBe(false);
    expect(invoices?.fields.some((field) => field.key === "customerOrder")).toBe(false);
    for (const transaction of [invoices, deliveries]) {
      expect(transaction?.fields).toContainEqual(
        expect.objectContaining({ key: "procurementReference", label: "Proc. Ref. No." }),
      );
      expect(transaction?.fields).toContainEqual(
        expect.objectContaining({ key: "lpo", label: "Linked LPO / PO", type: "select" }),
      );
    }
    expect(lpos?.title).toBe("LPO & PO");
    expect(lpos?.fields).toContainEqual(
      expect.objectContaining({
        key: "orderType",
        type: "select",
        options: ["LPO", "PO"],
      }),
    );
    expect(getRecords("lpos")).toEqual([]);
    expect(getRecords("customer-orders")).toEqual([]);
  });

  it("discards legacy browser demo data when hydrating SQLite state", () => {
    resetRecordStore();
    window.localStorage.setItem(
      "pureflex-erp-demo:v1",
      JSON.stringify({ projects: [{ id: "old" }] }),
    );
    window.localStorage.setItem(
      "pureflex-erp-project-comments:v1",
      JSON.stringify({ "project-1": [{ id: "old-comment" }] }),
    );
    window.localStorage.setItem("pureflex-theme", "dark");
    window.localStorage.setItem("pureflex-preference:local-user:view:projects", '{"sort":{}}');

    hydrateSqliteStore({ recordsByModule: {}, projectCommentsById: {} });

    expect(getRecords("projects")).toEqual([]);
    expect(getProjectComments("project-1")).toEqual([]);
    expect(window.localStorage.getItem("pureflex-erp-demo:v1")).toBeNull();
    expect(window.localStorage.getItem("pureflex-erp-project-comments:v1")).toBeNull();
    expect(window.localStorage.getItem("pureflex-theme")).toBeNull();
    expect(window.localStorage.getItem("pureflex-preference:local-user:view:projects")).toBeNull();
  });

  it("calculates receipt balance as invoice amount plus invoice outstanding less receipt total", () => {
    expect(calculateReceiptOutstandingBalance({ amount: 1000, outstandingBalance: 250 }, 400)).toBe(
      850,
    );
  });
});
