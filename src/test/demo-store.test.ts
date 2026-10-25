import { afterEach, describe, expect, it } from "vitest";
import {
  DEMO_MODULES,
  addProjectComment,
  archiveDemoRecord,
  getDemoRecords,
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

    const comment = addProjectComment(project.id, "Installation is underway.");

    expect(comment.stage).toBe(project.status);
    expect(getProjectComments(project.id)).toEqual([comment]);
    expect(
      getDemoRecords("audit").some((record) => record.category === "Project comment added"),
    ).toBe(true);
    expect(() => addProjectComment(project.id, "   ")).toThrow(
      "A project comment cannot be empty.",
    );
  });

  it("requires a validity date for quotations while keeping project links optional", () => {
    const quotation = DEMO_MODULES.find((module) => module.key === "quotations");
    const validityDate = quotation?.fields.find((field) => field.key === "validityDate");

    expect(validityDate).toMatchObject({ label: "Valid until", type: "date", required: true });
    expect(quotation?.fields.find((field) => field.key === "project")?.required).not.toBe(true);
    expect(quotation?.seeds.every((record) => Boolean(record.validityDate))).toBe(true);
    expect(quotation?.columns.some((column) => column.key === "validityDate")).toBe(true);

    const standaloneQuotation = saveDemoRecord("quotations", {
      reference: "QUO-2026-998",
      title: "Standalone quote",
      date: "2026-10-25",
      validityDate: "2026-11-25",
      status: "Draft",
    });
    expect(standaloneQuotation.project).toBe("");
  });

  it("requires a generated project reference number", () => {
    const project = DEMO_MODULES.find((module) => module.key === "projects");

    expect(project?.fields.find((field) => field.key === "reference")).toMatchObject({
      label: "Project reference",
      required: true,
    });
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
});
