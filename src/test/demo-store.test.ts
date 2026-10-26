import { afterEach, describe, expect, it } from "vitest";
import {
  DEMO_MODULES,
  addProjectComment,
  archiveDemoRecord,
  calculateReceiptOutstandingBalance,
  getDemoRecords,
  getExchangeRateToUGX,
  getProjectComments,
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
    expect(audit?.action).toBe("audit");
    expect(audit?.fields.some((field) => field.key === "description")).toBe(true);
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
      expect(DEMO_MODULES.find((module) => module.key === key)?.fields).toContainEqual(
        expect.objectContaining({ key: "lineItems", required: true }),
      );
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
    expect(invoices?.fields.find((field) => field.key === "quotation")?.type).toBe("select");
    expect(invoices?.fields.find((field) => field.key === "customerOrder")?.type).toBe("select");
    expect(invoices?.fields.find((field) => field.key === "owner")).toMatchObject({
      label: "Responsible person",
      type: "select",
    });
    for (const item of [vouchers, deliveries]) {
      expect(item?.fields.find((field) => field.key === "owner")).toMatchObject({
        label: "Responsible person",
        type: "select",
      });
      expect(item?.fields.some((field) => field.key === "severity")).toBe(false);
    }
    expect(invoices?.fields.find((field) => field.key === "outstandingBalance")?.type).toBe(
      "readonly",
    );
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
    expect(lpos?.fields.some((field) => ["severity", "owner"].includes(field.key))).toBe(false);
  });

  it("calculates receipt balance as invoice amount plus invoice outstanding less receipt total", () => {
    expect(calculateReceiptOutstandingBalance({ amount: 1000, outstandingBalance: 250 }, 400)).toBe(
      850,
    );
  });
});
