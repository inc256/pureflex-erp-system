import type { DemoRecord } from "@/lib/demo-store";
import { formatDate, formatMoney } from "@/lib/format";

export type TransactionDocumentLine = {
  itemNumber: string;
  description: string;
  quantity: string;
  unitPrice: number | null;
  taxRate: number | null;
  taxAmount: number | null;
  amount: number | null;
};

export type TransactionDocumentModel = {
  companyName: string;
  title: string;
  number: string;
  status: string;
  counterpartyLabel: string;
  counterparty: string;
  project: string;
  currency: string;
  amount: number;
  amountLabel: string;
  date: string;
  dueDate: string;
  dueDateLabel: string;
  metadata: { label: string; value: string }[];
  lines: TransactionDocumentLine[];
  notes: string;
  acceptanceFields: string[];
  disclaimer: string;
};

export const TRANSACTION_DOCUMENT_MODULES = new Set([
  "invoices",
  "quotations",
  "lpos",
  "customer-orders",
  "receipts",
  "supplier-invoices",
  "payment-vouchers",
  "credit-notes",
  "refunds",
  "deliveries",
]);

const DOCUMENT_TITLES: Record<
  string,
  {
    title: string;
    counterpartyLabel: string;
    amountLabel: string;
    dueDateLabel?: string;
    acceptanceFields?: string[];
  }
> = {
  invoices: { title: "Customer Invoice", counterpartyLabel: "Bill to", amountLabel: "Amount due" },
  quotations: {
    title: "Quotation",
    counterpartyLabel: "Prepared for",
    amountLabel: "Quoted total",
    dueDateLabel: "Valid until",
    acceptanceFields: ["Authorized signature", "Name and title", "Date", "Purchase order no."],
  },
  lpos: {
    title: "Local Purchase Order",
    counterpartyLabel: "Supplier",
    amountLabel: "Order total",
    acceptanceFields: ["Authorized by", "Date", "Accepted by supplier", "Date"],
  },
  "customer-orders": {
    title: "Customer Purchase Order",
    counterpartyLabel: "Customer",
    amountLabel: "Purchase order value",
    acceptanceFields: ["Customer authorization", "Name and title", "Date"],
  },
  receipts: {
    title: "Payment Receipt",
    counterpartyLabel: "Received from",
    amountLabel: "Amount received",
  },
  "supplier-invoices": {
    title: "Supplier Invoice Record",
    counterpartyLabel: "Supplier",
    amountLabel: "Invoice total",
  },
  "payment-vouchers": {
    title: "Payment Voucher",
    counterpartyLabel: "Payee",
    amountLabel: "Payment amount",
    acceptanceFields: ["Prepared by", "Reviewed by", "Authorized by", "Payment date"],
  },
  "credit-notes": {
    title: "Credit Note",
    counterpartyLabel: "Customer",
    amountLabel: "Credit amount",
  },
  refunds: {
    title: "Customer Refund",
    counterpartyLabel: "Customer",
    amountLabel: "Refund amount",
  },
  deliveries: {
    title: "Delivery Note",
    counterpartyLabel: "Delivered to",
    amountLabel: "Items total",
    acceptanceFields: ["Prepared by", "Delivered by", "Received by", "Date received"],
  },
};

function recordValue(record: DemoRecord, key: string) {
  const value = record[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function parseNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const parsed = Number(value.replace(/[,\s]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function parseLineItems(value: string, total: number): TransactionDocumentLine[] {
  const source = value.trim();
  if (source) {
    try {
      const parsed: unknown = JSON.parse(source);
      if (Array.isArray(parsed)) {
        const items = parsed.flatMap((item, index): TransactionDocumentLine[] => {
          if (!item || typeof item !== "object") return [];
          const line = item as Record<string, unknown>;
          const quantity = parseNumber(line.quantity ?? line.qty);
          const unitPrice = parseNumber(line.unitPrice ?? line.unit_price ?? line.price);
          const taxRate = parseNumber(line.taxRate ?? line.tax_rate ?? line.tax);
          const subtotal = quantity !== null && unitPrice !== null ? quantity * unitPrice : null;
          const taxAmount =
            subtotal === null || taxRate === null ? null : (subtotal * taxRate) / 100;
          const amount =
            parseNumber(line.amount ?? line.total) ??
            (subtotal === null ? null : subtotal + (taxAmount ?? 0));
          return [
            {
              itemNumber: String(line.itemNo ?? line.code ?? index + 1).padStart(3, "0"),
              description: String(line.description ?? line.title ?? line.name ?? "Item"),
              quantity: quantity === null ? "—" : String(quantity),
              unitPrice,
              taxRate,
              taxAmount,
              amount,
            },
          ];
        });
        if (items.length) return items;
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      // Free-text item descriptions are supported below.
    }
    const lines = source
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length) {
      return lines.map((line, index) => {
        const parts = line.split("|").map((part) => part.trim());
        const quantity = parseNumber(parts[1]);
        const unitPrice = parseNumber(parts[2]);
        const amount =
          parseNumber(parts[3]) ??
          (quantity !== null && unitPrice !== null ? quantity * unitPrice : null);
        const taxRate = parseNumber(parts[4]);
        const subtotal = quantity !== null && unitPrice !== null ? quantity * unitPrice : null;
        const taxAmount = subtotal === null || taxRate === null ? null : (subtotal * taxRate) / 100;
        return {
          itemNumber: String(index + 1).padStart(3, "0"),
          description: parts[0] || line,
          quantity: quantity === null ? "—" : String(quantity),
          unitPrice,
          taxRate,
          taxAmount,
          amount: amount ?? (subtotal === null ? null : subtotal + (taxAmount ?? 0)),
        };
      });
    }
  }
  return [
    {
      itemNumber: "001",
      description: "Amount recorded for this transaction",
      quantity: "1",
      unitPrice: total,
      taxRate: null,
      taxAmount: null,
      amount: total,
    },
  ];
}

export function createTransactionDocument(
  moduleKey: string,
  record: DemoRecord,
  companyName = "Pureflex Systems Integration Ltd",
): TransactionDocumentModel {
  const config = DOCUMENT_TITLES[moduleKey];
  if (!config) throw new Error(`No document format is configured for "${moduleKey}".`);
  const currency = record.currency || "UGX";
  const amount = Number(record.amount || 0);
  const dueDateValue =
    moduleKey === "quotations" ? record.validityDate || record.dueDate : record.dueDate;
  const metadata = [
    { label: "Document date", value: formatDate(record.date) },
    ...(record.project ? [{ label: "Related project", value: record.project }] : []),
    ...(record.quotation ? [{ label: "Quotation reference", value: record.quotation }] : []),
    ...(record.customerOrder ? [{ label: "Customer PO", value: record.customerOrder }] : []),
    ...(record.lpo ? [{ label: "Supplier LPO", value: record.lpo }] : []),
    ...(record.supplierInvoiceNumber
      ? [{ label: "Supplier invoice no.", value: record.supplierInvoiceNumber }]
      : []),
    ...(record.paymentTerms ? [{ label: "Payment terms", value: record.paymentTerms }] : []),
    ...(record.paymentMethod ? [{ label: "Payment method", value: record.paymentMethod }] : []),
    ...(record.paymentReference
      ? [{ label: "Payment reference", value: record.paymentReference }]
      : []),
    ...(record.invoiceAllocation
      ? [{ label: "Related invoice", value: record.invoiceAllocation }]
      : []),
    ...(record.paymentAllocation !== undefined && record.paymentAllocation !== ""
      ? [
          {
            label: "Payments allocated",
            value: formatMoney(Number(record.paymentAllocation), currency),
          },
        ]
      : []),
    ...(record.taxRate !== undefined && record.taxRate !== ""
      ? [{ label: "Tax rate", value: `${record.taxRate}%` }]
      : []),
    ...(record.discount !== undefined && record.discount !== ""
      ? [{ label: "Discount", value: formatMoney(Number(record.discount), currency) }]
      : []),
  ];

  return {
    companyName,
    title: config.title,
    number: record.reference,
    status: moduleKey === "receipts" ? "" : record.status,
    counterpartyLabel: config.counterpartyLabel,
    counterparty: record.counterparty || record.recipient || "Not specified",
    project: record.project,
    currency,
    amount,
    amountLabel: config.amountLabel,
    date: formatDate(record.date),
    dueDate: formatDate(dueDateValue),
    dueDateLabel: config.dueDateLabel ?? "Due / required by",
    metadata,
    lines: parseLineItems(recordValue(record, "lineItems"), amount),
    notes: record.description,
    acceptanceFields: config.acceptanceFields ?? [],
    disclaimer: "Review all names, dates, amounts and terms before issuing this document.",
  };
}
