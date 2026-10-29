import { afterEach, describe, expect, it } from "vitest";
import { getDemoRecords, resetDemoData, saveDemoRecord } from "@/lib/demo-store";
import { createTransactionDocument } from "@/lib/transaction-documents";

describe("transaction document data", () => {
  afterEach(() => resetDemoData());

  it("creates printable invoice details and parses structured line items", () => {
    resetDemoData();
    const invoice = saveDemoRecord("invoices", {
      reference: "INV-2026-999",
      title: "Test invoice",
      counterparty: "Acacia Health Group",
      project: "Kampala HQ network upgrade",
      date: "2026-10-24",
      dueDate: "2026-11-23",
      amount: 150_000,
      currency: "UGX",
      status: "Unpaid",
      lineItems: JSON.stringify([
        { itemNo: "001", description: "Network equipment", quantity: 3, unitPrice: 50_000 },
      ]),
    });

    const document = createTransactionDocument("invoices", invoice);

    expect(document.title).toBe("Customer Invoice");
    expect(document.number).toBe("INV-2026-999");
    expect(document.counterparty).toBe("Acacia Health Group");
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
      const record = getDemoRecords(module)[0];
      const document = createTransactionDocument(module, record);
      expect(document.number).toBe(record.reference);
      expect(document).not.toHaveProperty("status");
    }
  });

  it("uses transaction-specific totals and adds sign-off fields where relevant", () => {
    const receipt = createTransactionDocument("receipts", getDemoRecords("receipts")[0]);
    const quotation = createTransactionDocument("quotations", getDemoRecords("quotations")[0]);

    expect(receipt.amountLabel).toBe("Amount received");
    expect(receipt).not.toHaveProperty("status");
    expect(quotation.amountLabel).toBe("Quoted total");
    expect(quotation).not.toHaveProperty("acceptanceFields");
  });

  it("adds quotation attention details from the selected customer profile", () => {
    const quotation = getDemoRecords("quotations").find(
      (record) => record.counterparty === "Lakeview Foods Ltd",
    );
    const customer = getDemoRecords("customers").find(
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
    const customer = getDemoRecords("customers").find(
      (record) => record.title === "Lakeview Foods Ltd",
    );
    if (!customer) throw new Error("Customer test data is unavailable.");
    const quotation = saveDemoRecord("quotations", {
      reference: "QUO-2026-994",
      title: "Monitoring deployment",
      counterparty: customer.title,
      recipientLocation: "Jinja Industrial Area",
      recipientContact: "Isaac Muwanga",
      recipientEmail: "procurement@lakeview.ug",
      date: "2026-10-27",
      amount: 100,
      status: "Draft",
      lineItems: JSON.stringify([{ description: "Monitoring", quantity: 1, unitPrice: 100 }]),
    });
    const invoice = saveDemoRecord("invoices", {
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
      title: "",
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
  });

  it("labels a receipt's related invoice in its document metadata", () => {
    const receipt = saveDemoRecord("receipts", {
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
    resetDemoData();
    const invoice = saveDemoRecord("invoices", {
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
    resetDemoData();
    const invoice = saveDemoRecord("invoices", {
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
    const record = saveDemoRecord("quotations", {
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

  it("uses configured company footer details and the responsible user's signature", () => {
    const invoice = getDemoRecords("invoices")[0];
    if (!invoice) throw new Error("Invoice test data is unavailable.");
    const settings = getDemoRecords("settings").map((setting) => {
      if (setting.title === "TIN") return { ...setting, description: "TIN-123456" };
      if (setting.title === "Phone numbers") return { ...setting, description: "+256 700 000 000" };
      return setting;
    });
    const users = getDemoRecords("users").map((user) =>
      user.title === invoice.owner
        ? {
            ...user,
            digitalSignature:
              "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=",
          }
        : user,
    );

    const document = createTransactionDocument("invoices", invoice, { settings, users });

    expect(document.tin).toBe("TIN-123456");
    expect(document.footerDetails).toContain("Phone: +256 700 000 000");
    expect(document.signatureDataUrl).toBe(
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXioAAAAASUVORK5CYII=",
    );
    expect(document.signerName).toBe(invoice.owner);
  });

  it("uses delivery reference and invoice-style address details", () => {
    const delivery = getDemoRecords("deliveries")[0];
    if (!delivery) throw new Error("Delivery test data is unavailable.");
    const document = createTransactionDocument("deliveries", delivery, {
      settings: getDemoRecords("settings"),
    });

    expect(document.metadata).toContainEqual({ label: "Ref", value: delivery.reference });
    expect(document.attention).not.toBeNull();
  });

  it("reads each bank field independently from settings", () => {
    const invoice = getDemoRecords("invoices")[0];
    if (!invoice) throw new Error("Invoice test data is unavailable.");

    const settings = getDemoRecords("settings").map((setting) => {
      if (setting.title === "Bank account name")
        return { ...setting, description: "Pureflex Trading Ltd" };
      if (setting.title === "A/C") return { ...setting, description: "1234567890" };
      if (setting.title === "Branch") return { ...setting, description: "Kampala" };
      if (setting.title === "SWIFT") return { ...setting, description: "UGXUGK22" };
      return setting;
    });

    const document = createTransactionDocument("invoices", invoice, { settings });

    expect(document.bankDetails).toEqual({
      accountName: "Pureflex Trading Ltd",
      accountNumber: "1234567890",
      branch: "Kampala",
      swiftCode: "UGXUGK22",
    });
  });

  it("always includes the company TIN field and accepts PNG digital signatures only", () => {
    const invoice = getDemoRecords("invoices")[0];
    if (!invoice) throw new Error("Invoice test data is unavailable.");
    const settings = getDemoRecords("settings");
    const users = getDemoRecords("users").map((user) =>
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
      expect(createTransactionDocument(module, getDemoRecords(module)[0]).tin).toBe(
        "Not set in Settings",
      );
    }
    expect(document.signatureDataUrl).toBe("");
  });
});
