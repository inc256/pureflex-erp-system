import { afterEach, describe, expect, it } from "vitest";
import {
  DEMO_MODULES,
  addProjectComment,
  archiveDemoRecord,
  calculateReceiptOutstandingBalance,
  closeOverdueProjects,
  generateNextReference,
  getDemoRecords,
  getExchangeRateToUGX,
  getProjectComments,
  isValidReferenceFormat,
  resetDemoData,
  saveDemoRecord,
} from "@/lib/demo-store";

describe("local demo workspace", () => {
  afterEach(() => resetDemoData());

  it("provides a local UI module for every sidebar destination", () => {
    const keys = new Set(DEMO_MODULES.map((module) => module.key));
    expect(keys.size).toBeGreaterThanOrEqual(20);
    expect(keys.has("projects")).toBe(true);
    expect(keys.has("payment-vouchers")).toBe(true);
    expect(keys.has("users")).toBe(true);
    expect(keys.has("approvals")).toBe(false);
  });

  it("generates references from per-module templates configured in Settings", () => {
    const projectModule = DEMO_MODULES.find((item) => item.key === "projects");
    const existing = getDemoRecords("projects")[0];
    const settings = getDemoRecords("settings");
    const projectFormat = settings.find((item) => item.title === "Reference format · projects");
    if (!projectModule || !existing) throw new Error("Project test data is unavailable.");
    expect(projectFormat?.description).toBe("{PREFIX}-{YYYY}-{SEQ}");
    for (const key of [
      "receipts",
      "payment-vouchers",
      "supplier-invoices",
      "deliveries",
      "documents",
    ]) {
      expect(settings.some((item) => item.title === `Reference format · ${key}`)).toBe(true);
      const module = DEMO_MODULES.find((item) => item.key === key);
      if (!module) throw new Error(`Missing ${key} module test fixture.`);
      expect(generateNextReference(module, [], settings, 2026)).toBe(
        `${module.referencePrefix}-2026-001`,
      );
    }
    expect(settings.some((item) => item.title === "Project reference format")).toBe(false);
    expect(settings.some((item) => item.title === "Customer invoice format")).toBe(false);

    const generated = generateNextReference(
      projectModule,
      [{ ...existing, reference: "PRJ-2026-007" }],
      settings,
      2026,
    );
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

  it("provides editable demo registers for each administration module", () => {
    const users = DEMO_MODULES.find((module) => module.key === "users");
    const settings = DEMO_MODULES.find((module) => module.key === "settings");
    const audit = DEMO_MODULES.find((module) => module.key === "audit");

    expect(users?.fields.some((field) => field.key === "category" && field.required)).toBe(true);
    expect(users?.fields.some((field) => field.key === "permissions")).toBe(true);
    expect(settings?.seeds.length).toBeGreaterThanOrEqual(10);
    expect(
      settings?.fields.some((field) => field.key === "category" && field.options?.length),
    ).toBe(true);
    const customers = DEMO_MODULES.find((module) => module.key === "customers");
    expect(
      ["location", "counterparty", "owner"].every((key) =>
        customers?.fields.some((field) => field.key === key && field.required),
      ),
    ).toBe(true);
    const quotations = DEMO_MODULES.find((module) => module.key === "quotations");
    expect(
      ["recipientLocation", "recipientContact", "recipientEmail"].every((key) =>
        quotations?.fields.some((field) => field.key === key && field.required),
      ),
    ).toBe(true);
    expect(audit?.action).toBe("audit");
    expect(audit?.fields.some((field) => field.key === "description")).toBe(true);
    expect(
      settings?.seeds.some(
        (setting) => setting.title === "TIN" && setting.category === "Company profile",
      ),
    ).toBe(true);
  });

  it("persists local record edits and audit events without a backend", () => {
    resetDemoData();
    const created = saveDemoRecord("projects", {
      reference: "PRJ-2026-999",
      title: "Local demo test project",
      status: "Planning",
      dueDate: "2026-12-31",
    });

    expect(getDemoRecords("projects").some((record) => record.id === created.id)).toBe(true);
    expect(
      getDemoRecords("audit").some((record) => record.counterparty === created.reference),
    ).toBe(true);

    archiveDemoRecord("projects", created.id, true, "Test archive");
    expect(getDemoRecords("projects").find((record) => record.id === created.id)?.archived).toBe(
      true,
    );
  });

  it("closes active projects when their deadline is reached", () => {
    resetDemoData();
    const overdue = saveDemoRecord("projects", {
      reference: "PRJ-2026-997",
      title: "Overdue project",
      status: "In progress",
      dueDate: "2026-10-29",
    });
    const completed = saveDemoRecord("projects", {
      reference: "PRJ-2026-996",
      title: "Completed project",
      status: "Completed",
      dueDate: "2026-10-28",
    });
    const future = saveDemoRecord("projects", {
      reference: "PRJ-2026-995",
      title: "Future project",
      status: "Planning",
      dueDate: "2026-10-30",
    });

    expect(closeOverdueProjects("2026-10-29").map((project) => project.id)).toContain(overdue.id);
    expect(getDemoRecords("projects").find((project) => project.id === overdue.id)?.status).toBe(
      "Closed",
    );
    expect(getDemoRecords("projects").find((project) => project.id === completed.id)?.status).toBe(
      "Completed",
    );
    expect(getDemoRecords("projects").find((project) => project.id === future.id)?.status).toBe(
      "Planning",
    );
    expect(DEMO_MODULES.find((module) => module.key === "projects")?.statuses).toContain("Closed");
  });

  it("keeps project comments with the stage where they were posted", () => {
    resetDemoData();
    const project = getDemoRecords("projects")[0];
    const activeUser = getDemoRecords("users").find((user) => user.status === "Active");
    expect(activeUser).toBeDefined();

    const comment = addProjectComment(project.id, "Installation is underway.", activeUser?.title);

    expect(comment.stage).toBe(project.status);
    expect(comment.taggedUser).toBe(activeUser?.title);
    expect(getProjectComments(project.id)).toEqual([comment]);
    expect(
      getDemoRecords("audit").some((record) => record.category === "Project comment added"),
    ).toBe(true);
    expect(() => addProjectComment(project.id, "   ")).toThrow(
      "A project comment cannot be empty.",
    );
    expect(() => addProjectComment(project.id, "Needs review.", "Unknown User")).toThrow(
      "Choose an active user to tag in the project comment.",
    );
  });

  it("allows project comments to tag linked receipts, invoices and files", () => {
    resetDemoData();
    const project = getDemoRecords("projects")[0];
    const invoice = getDemoRecords("invoices").find((record) => record.project === project.title);
    const receipt = getDemoRecords("receipts").find((record) => record.project === project.title);
    if (!invoice || !receipt) throw new Error("Linked comment test records are unavailable.");
    const file = saveDemoRecord("documents", {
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
        { moduleKey: "users", recordId: getDemoRecords("users")[0].id },
      ]),
    ).toThrow("Choose a supported project-related record to tag.");
  });

  it("requires a validity date for quotations while keeping project links optional", () => {
    const quotation = DEMO_MODULES.find((module) => module.key === "quotations");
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
    expect(quotation?.seeds.every((record) => Boolean(record.validityDate))).toBe(true);
    expect(quotation?.columns.some((column) => column.key === "validityDate")).toBe(true);
    expect(getExchangeRateToUGX("UGX")).toBe(1);
    expect(getExchangeRateToUGX("USD")).toBe(3750);
    expect(getExchangeRateToUGX("EUR")).toBeUndefined();

    const standaloneQuotation = saveDemoRecord("quotations", {
      reference: "QUO-2026-998",
      title: "Standalone quote",
      date: "2026-10-25",
      validityDate: "2026-11-25",
      status: "Draft",
    });

    expect(standaloneQuotation.project).toBe("");
  });

  it("names and exposes the user register as User Management", () => {
    const users = DEMO_MODULES.find((module) => module.key === "users");
    expect(users?.title).toBe("User Management");
  });

  it("requires a generated project reference number", () => {
    const project = DEMO_MODULES.find((module) => module.key === "projects");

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
    expect(project?.seeds.every((record) => Boolean(record.scopeProgress))).toBe(true);
    expect(
      DEMO_MODULES.find((module) => module.key === "quotations")?.fields.some((field) =>
        /revision reason/i.test(field.label),
      ),
    ).toBe(false);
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
      const fields = DEMO_MODULES.find((module) => module.key === key)?.fields;
      expect(fields).toContainEqual(expect.objectContaining({ key: "lineItems", required: true }));
      expect(fields).toContainEqual(expect.objectContaining({ key: "taxRate" }));
    }
  });

  it("configures transaction dropdowns, settings-backed rates, and item-derived LPO and delivery totals", () => {
    const module = (key: string) => DEMO_MODULES.find((item) => item.key === key);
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
    expect(receipts?.seeds.every((seed) => !seed.status)).toBe(true);
    for (const item of [invoices, receipts, lpos, vouchers, deliveries]) {
      expect(item?.fields.some((field) => field.key === "category")).toBe(false);
    }
    expect(invoices?.fields.some((field) => field.key === "quotation")).toBe(false);
    expect(invoices?.fields.find((field) => field.key === "customerOrder")?.type).toBe("select");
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
        DEMO_MODULES.find((item) => item.key === key)?.fields.find(
          (field) => field.key === "useDigitalSignature",
        ),
      ).toMatchObject({ label: "Use digital signature", type: "checkbox" });
    }
    expect(invoices?.fields.find((field) => field.key === "outstandingBalance")?.type).toBe(
      "readonly",
    );
    expect(
      DEMO_MODULES.find((item) => item.key === "users")?.fields.find(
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
    const module = (key: string) => DEMO_MODULES.find((item) => item.key === key);
    const projects = module("projects");
    const invoices = module("invoices");
    const deliveries = module("deliveries");
    const lpos = module("lpos");

    expect(projects?.fields).toContainEqual(
      expect.objectContaining({ key: "procurementReference", label: "Proc. Ref. No." }),
    );
    expect(invoices?.fields.some((field) => field.key === "quotation")).toBe(false);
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
  });

  it("calculates receipt balance as invoice amount plus invoice outstanding less receipt total", () => {
    expect(calculateReceiptOutstandingBalance({ amount: 1000, outstandingBalance: 250 }, 400)).toBe(
      850,
    );
  });
});
