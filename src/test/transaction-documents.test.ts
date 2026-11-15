import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getRecords, resetRecordStore, saveRecord } from "@/lib/record-store";
import { createTransactionDocument } from "@/lib/transaction-documents";

function getFirstRecord(module: string) {
  const record = getRecords(module)[0];
  if (!record) throw new Error(`No test record found for ${module}.`);
  return record;
}

describe("transaction document data", () => {
  beforeEach(() => {
    resetRecordStore();
    const modules = [
      "receipts",
      "quotations",
      "lpos",
      "customer-orders",
      "invoices",
      "supplier-invoices",
      "payment-vouchers",
      "credit-notes",
      "refunds",
      "deliveries",
    ];
    for (const module of modules) {
      saveRecord(module, {
        reference: `${module.toUpperCase()}-TEST-001`,
        title: `${module} test record`,
        counterparty: "Lakeview Foods Ltd",
        project: "Test project",
        date: "2026-10-24",
        currency: "UGX",
        status: "Draft",
        owner: "Test User",
        lineItems: JSON.stringify([{ description: "Test item", quantity: 1, unitPrice: 100 }]),
      });
    }
    saveRecord("customers", {
      title: "Lakeview Foods Ltd",
      counterparty: "Isaac Muwanga",
      location: "Jinja",
      owner: "isaac@lakeview.ug",
    });
    saveRecord("users", { title: "Test User", status: "Active" });
  });

  afterEach(() => resetRecordStore());

  it("creates printable invoice details and parses structured line items", () => {
    const invoice = saveRecord("invoices", {
      reference: "INV-2026-999",
      title: "Test invoice",
      counterparty: "Acacia Health Group",
      project: "Kampala HQ network upgrade",
      date: "2026-10-24",
      dueDate: "2026-11-23",
      amount: 150_000,
      currency: "UGX",
      status: "Unpaid",
      customerOrder: "CPO-2026-003",
      lineItems: JSON.stringify([
        { itemNo: "001", description: "Network equipment", quantity: 3, unitPrice: 50_000 },
      ]),
    });

    const document = createTransactionDocument("invoices", invoice);

    expect(document.title).toBe("Tax Invoice");
    expect(document.number).toBe("INV-2026-999");
    expect(document.counterparty).toBe("Acacia Health Group");
    expect(document.metadata).not.toContainEqual({ label: "TIN", value: document.tin });
    expect(document.metadata).not.toContainEqual({
      label: "Customer PO",
      value: "CPO-2026-003",
    });
    expect(document.project).toBe("Kampala HQ network upgrade");
    expect(document.lines).toEqual([
      {
        itemNumber: "001",
        modelPartNumber: "",
        description: "Network equipment",
        quantity: "3",
        unitPrice: 50_000,
        taxRate: null,
        taxAmount: null,
        amount: 150_000,
      },
    ]);
    expect(document.amount).toBe(150_000);
    expect(document.subtotal).toBe(150_000);
    expect(document.taxAmount).toBe(0);
    expect(document.amountLabel).toBe("Amount due");
    expect(document).not.toHaveProperty("acceptanceFields");
    expect(document.disclaimer.toLowerCase()).not.toContain("demo");
  });

  it("provides document templates for customer and supplier transactions", () => {
    const modules = [
      "receipts",
      "quotations",
      "lpos",
      "customer-orders",
      "invoices",
      "supplier-invoices",
      "payment-vouchers",
      "credit-notes",
      "refunds",
      "deliveries",
    ];
    for (const module of modules) {
      const record = getFirstRecord(module);
      const document = createTransactionDocument(module, record);
      expect(document.number).toBe(record.reference);
      expect(document).not.toHaveProperty("status");
    }
  });

  it("creates purchase order documents without dates and hides quotation references on invoices", () => {
    const purchaseOrder = saveRecord("lpos", {
      reference: "LPO-2026-900",
      title: "Network switches",
      orderType: "PO",
      date: "2026-10-28",
      dueDate: "2026-11-28",
      status: "Draft",
    });
    const invoice = saveRecord("invoices", {
      reference: "INV-2026-900",
      title: "Network switches",
      quotation: "QUO-2026-007",
      procurementReference: "PROC-2026-014",
      date: "2026-10-28",
      status: "Draft",
    });
    const quotation = saveRecord("quotations", {
      reference: "QUO-2026-900",
      title: "Network switches",
      procurementReference: "PROC-2026-014",
      date: "2026-10-28",
      status: "Draft",
    });

    const purchaseOrderDocument = createTransactionDocument("lpos", purchaseOrder);
    const invoiceDocument = createTransactionDocument("invoices", invoice);
    const quotationDocument = createTransactionDocument("quotations", quotation);

    expect(purchaseOrderDocument.title).toBe("Purchase Order");
    expect(purchaseOrderDocument.dueDate).toBe("—");
    expect(purchaseOrderDocument.metadata).not.toContainEqual(
      expect.objectContaining({ label: "Document date" }),
    );
    expect(invoiceDocument.metadata).toContainEqual({
      label: "Proc. Ref. No.",
      value: "PROC-2026-014",
    });
    expect(quotationDocument.metadata).toContainEqual({
      label: "Proc. Ref. No.",
      value: "PROC-2026-014",
    });
    expect(invoiceDocument.metadata).not.toContainEqual(
      expect.objectContaining({ label: "Quotation reference" }),
    );
    expect(invoiceDocument.metadata).not.toContainEqual(
      expect.objectContaining({ label: "Document date" }),
    );
  });

  it("uses transaction-specific totals and adds sign-off fields where relevant", () => {
    const receipt = createTransactionDocument("receipts", getFirstRecord("receipts"));
    const quotation = createTransactionDocument("quotations", getFirstRecord("quotations"));

    expect(receipt.amountLabel).toBe("Amount received");
    expect(receipt).not.toHaveProperty("status");
    expect(quotation.amountLabel).toBe("Quoted total");
    expect(quotation).not.toHaveProperty("acceptanceFields");
  });

  it("adds quotation attention details from the selected customer profile", () => {
    const quotation = getRecords("quotations").find(
      (record) => record.counterparty === "Lakeview Foods Ltd",
    );
    const customer = getRecords("customers").find(
      (record) => record.title === "Lakeview Foods Ltd",
    );
    if (!quotation || !customer) throw new Error("Quotation recipient test data is unavailable.");

    const document = createTransactionDocument("quotations", quotation, {
      customers: [customer],
    });

    expect(document.counterparty).toBe("Lakeview Foods Ltd");
    expect(document.attention).toEqual({
      title: "",
      contact: "Isaac Muwanga",
      location: "Jinja",
      email: "isaac@lakeview.ug",
    });
  });

  it("uses quotation attention fields and includes customer details on other documents", () => {
    const customerRecord = getRecords("customers").find(
      (record) => record.title === "Lakeview Foods Ltd",
    );
    if (!customerRecord) throw new Error("Customer test data is unavailable.");
    const customer = { ...customerRecord, taxNumber: "CLIENT-TIN-123" };
    const quotation = saveRecord("quotations", {
      reference: "QUO-2026-994",
      title: "Monitoring deployment",
      counterparty: customer.title,
      attentionName: "Procurement Manager",
      recipientLocation: "Jinja Industrial Area",
      recipientContact: "Isaac Muwanga",
      recipientEmail: "procurement@lakeview.ug",
      date: "2026-10-27",
      amount: 100,
      status: "Draft",
      lineItems: JSON.stringify([{ description: "Monitoring", quantity: 1, unitPrice: 100 }]),
    });
    const invoice = saveRecord("invoices", {
      reference: "INV-2026-994",
      title: "Monitoring deployment",
      counterparty: customer.title,
      date: "2026-10-27",
      amount: 100,
      status: "Draft",
      lineItems: JSON.stringify([{ description: "Monitoring", quantity: 1, unitPrice: 100 }]),
    });

    const quoteDocument = createTransactionDocument("quotations", quotation, {
      customers: [customer],
    });
    const invoiceDocument = createTransactionDocument("invoices", invoice, {
      customers: [customer],
    });

    expect(quoteDocument.attention).toEqual({
      title: "Procurement Manager",
      contact: "Isaac Muwanga",
      location: "Jinja Industrial Area",
      email: "procurement@lakeview.ug",
    });
    expect(invoiceDocument.attention).toEqual({
      title: "",
      contact: "Isaac Muwanga",
      location: "Jinja",
      email: "isaac@lakeview.ug",
    });
    expect(invoiceDocument.recipientTin).toBe("CLIENT-TIN-123");
  });

  it("labels a receipt's related invoice in its document metadata", () => {
    const receipt = saveRecord("receipts", {
      reference: "RCT-2026-999",
      title: "Invoice payment",
      invoiceAllocation: "INV-2026-071",
      date: "2026-10-26",
      amount: 100,
      currency: "UGX",
      status: "Partially allocated",
    });
    const document = createTransactionDocument("receipts", receipt);

    expect(document.metadata).toContainEqual({
      label: "Related invoice",
      value: "INV-2026-071",
    });
  });

  it("parses item tax and includes it in the line total", () => {
    const invoice = saveRecord("invoices", {
      reference: "INV-2026-998",
      title: "Taxed items",
      date: "2026-10-24",
      amount: 236,
      currency: "UGX",
      status: "Unpaid",
      lineItems: JSON.stringify([
        { description: "Equipment", quantity: 2, unitPrice: 100, taxRate: 18 },
      ]),
    });

    const document = createTransactionDocument("invoices", invoice);
    expect(document.lines[0]).toMatchObject({
      taxRate: null,
      taxAmount: null,
      amount: 200,
    });
    expect(document).toMatchObject({
      subtotal: 200,
      taxRate: 18,
      taxAmount: 36,
      amount: 236,
    });
  });

  it("parses multiple structured line items for detailed record display", () => {
    const invoice = saveRecord("invoices", {
      reference: "INV-2026-997",
      title: "Data centre assessment",
      date: "2026-10-24",
      amount: 9_395_000,
      currency: "UGX",
      status: "Unpaid",
      lineItems: JSON.stringify([
        {
          description: "Data centre assessment",
          quantity: "1",
          unitPrice: "9200000",
          taxRate: "0",
        },
        { description: "Cables", quantity: "13", unitPrice: "15000", taxRate: "0" },
      ]),
    });

    const document = createTransactionDocument("invoices", invoice);

    expect(document.lines).toMatchObject([
      {
        description: "Data centre assessment",
        quantity: "1",
        unitPrice: 9_200_000,
        taxRate: null,
        amount: 9_200_000,
      },
      {
        description: "Cables",
        quantity: "13",
        unitPrice: 15_000,
        taxRate: null,
        amount: 195_000,
      },
    ]);
  });

  it("shows the quotation validity date without requiring a linked project", () => {
    const record = saveRecord("quotations", {
      reference: "QUO-2026-999",
      title: "Independent quotation",
      validityDate: "2026-11-30",
      date: "2026-10-25",
      amount: 125_000,
      status: "Draft",
    });
    const document = createTransactionDocument("quotations", record);

    expect(document.dueDateLabel).toBe("Valid until");
    expect(document.dueDate).not.toBe("—");
    expect(document.project).toBe("");
  });

  it("keeps quotation costing inputs internal to the printed customer document", () => {
    const quotation = saveRecord("quotations", {
      reference: "QUO-2026-996",
      title: "Costed equipment",
      date: "2026-10-25",
      amount: 120,
      currency: "UGX",
      status: "Draft",
      lineItems: JSON.stringify([
        {
          description: "Equipment",
          quantity: 1,
          unitPrice: 120,
          costing: {
            enabled: true,
            costPrice: "100",
            freight: "0",
            unbsRate: "0",
            dutyRate: "0",
            financingRate: "0",
            markupRate: "20",
          },
        },
      ]),
    });

    const document = createTransactionDocument("quotations", quotation);

    expect(document.lines).toEqual([
      expect.objectContaining({
        description: "Equipment",
        unitPrice: 120,
        amount: 120,
      }),
    ]);
    expect(document.lines[0]).not.toHaveProperty("costing");
  });

  it("uses configured company details and the opted-in responsible user's signature", () => {
    const invoice = getRecords("invoices")[0];
    if (!invoice) throw new Error("Invoice test data is unavailable.");
    const signedInvoice = { ...invoice, useDigitalSignature: true };
    const settings = [
      saveRecord("settings", {
        title: "TIN",
        description: "TIN-123456",
        category: "Company profile",
      }),
      saveRecord("settings", {
        title: "Phone numbers",
        description: "+256 700 000 000",
        category: "Company profile",
      }),
    ];
    const users = getRecords("users").map((user) =>
      user.title === signedInvoice.owner
        ? {
            ...user,
            digitalSignature:
              "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=",
          }
        : user,
    );

    const document = createTransactionDocument("invoices", signedInvoice, { settings, users });

    expect(document.tin).toBe("TIN-123456");
    expect(document.footerDetails).toContain("Phone: +256 700 000 000");
    expect(document.signatureDataUrl).toBe(
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=",
    );
    expect(document.signerName).toBe(signedInvoice.owner);
    expect(document.useDigitalSignature).toBe(true);
  });

  it("leaves a signature line available when digital signatures are disabled", () => {
    const invoice = getRecords("invoices")[0];
    if (!invoice) throw new Error("Invoice test data is unavailable.");
    const users = getRecords("users").map((user) =>
      user.title === invoice.owner
        ? {
            ...user,
            digitalSignature:
              "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=",
          }
        : user,
    );

    const document = createTransactionDocument(
      "invoices",
      { ...invoice, useDigitalSignature: false },
      { users },
    );

    expect(document.signatureDataUrl).toBe("");
    expect(document.signerName).toBe(invoice.owner);
    expect(document.useDigitalSignature).toBe(false);
  });

  it("uses delivery reference and invoice-style address details", () => {
    const delivery = getRecords("deliveries")[0];
    if (!delivery) throw new Error("Delivery test data is unavailable.");
    const document = createTransactionDocument("deliveries", delivery, {
      settings: getRecords("settings"),
    });

    expect(document.metadata).toContainEqual({ label: "Ref", value: delivery.reference });
    expect(document.attention).not.toBeNull();
  });

  it("reads each bank field independently from settings", () => {
    const invoice = getRecords("invoices")[0];
    if (!invoice) throw new Error("Invoice test data is unavailable.");

    const settings = [
      saveRecord("settings", { title: "Bank account name", description: "Pureflex Trading Ltd" }),
      saveRecord("settings", { title: "A/C", description: "1234567890" }),
      saveRecord("settings", { title: "Branch", description: "Kampala" }),
      saveRecord("settings", { title: "SWIFT", description: "UGXUGK22" }),
    ];

    const document = createTransactionDocument("invoices", invoice, { settings });

    expect(document.bankDetails).toEqual({
      accountName: "Pureflex Trading Ltd",
      accountNumber: "1234567890",
      branch: "Kampala",
      swiftCode: "UGXUGK22",
    });
  });

  it("always includes the company TIN field and accepts PNG digital signatures only", () => {
    const invoice = getRecords("invoices")[0];
    if (!invoice) throw new Error("Invoice test data is unavailable.");
    const settings = getRecords("settings");
    const users = getRecords("users").map((user) =>
      user.title === invoice.owner
        ? { ...user, digitalSignature: "data:image/jpeg;base64,aGVsbG8=" }
        : user,
    );

    const document = createTransactionDocument("invoices", invoice, { settings, users });

    for (const module of [
      "quotations",
      "invoices",
      "receipts",
      "customer-orders",
      "lpos",
      "supplier-invoices",
      "payment-vouchers",
      "credit-notes",
      "refunds",
      "deliveries",
    ]) {
      expect(createTransactionDocument(module, getFirstRecord(module)).tin).toBe(
        "Not set in Settings",
      );
    }
    expect(document.signatureDataUrl).toBe("");
  });
});
