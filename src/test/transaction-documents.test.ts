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
        description: "Network equipment",
        quantity: "3",
        unitPrice: 50_000,
        taxRate: null,
        taxAmount: null,
        amount: 150_000,
      },
    ]);
    expect(document.amount).toBe(150_000);
    expect(document.amountLabel).toBe("Amount due");
    expect(document.acceptanceFields).toEqual([]);
    expect(document.disclaimer.toLowerCase()).not.toContain("demo");
  });

  it("provides document templates for customer and supplier transactions", () => {
    const modules = [
      "receipts",
      "quotations",
      "lpos",
      "customer-orders",
      "supplier-invoices",
      "payment-vouchers",
    ];
    for (const module of modules) {
      const record = getDemoRecords(module)[0];
      expect(createTransactionDocument(module, record).number).toBe(record.reference);
    }
  });

  it("uses transaction-specific totals and adds sign-off fields where relevant", () => {
    const receipt = createTransactionDocument("receipts", getDemoRecords("receipts")[0]);
    const quotation = createTransactionDocument("quotations", getDemoRecords("quotations")[0]);

    expect(receipt.amountLabel).toBe("Amount received");
    expect(receipt.acceptanceFields).toEqual([]);
    expect(quotation.amountLabel).toBe("Quoted total");
    expect(quotation.acceptanceFields).toContain("Authorized signature");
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
      taxRate: 18,
      taxAmount: 36,
      amount: 236,
    });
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
});
