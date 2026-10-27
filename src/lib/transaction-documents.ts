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
  footerDetails: string[];
  title: string;
  number: string;
  signerName: string;
  signatureDataUrl: string;
  counterpartyLabel: string;
  counterparty: string;
  attention: { title: string; contact: string; location: string; email: string } | null;
  project: string;
  currency: string;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  amount: number;
  amountLabel: string;
  date: string;
  dueDate: string;
  dueDateLabel: string;
  metadata: { label: string; value: string }[];
  lines: TransactionDocumentLine[];
  notes: string;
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

const CUSTOMER_DOCUMENT_MODULES = new Set([
  "quotations",
  "customer-orders",
  "invoices",
  "receipts",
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
  }
> = {
  invoices: { title: "Customer Invoice", counterpartyLabel: "Bill to", amountLabel: "Amount due" },
  quotations: {
    title: "Quotation",
    counterpartyLabel: "Prepared for",
    amountLabel: "Quoted total",
    dueDateLabel: "Valid until",
  },
  lpos: {
    title: "Local Purchase Order",
    counterpartyLabel: "Supplier",
    amountLabel: "Order total",
  },
  "customer-orders": {
    title: "Customer Purchase Order",
    counterpartyLabel: "Customer",
    amountLabel: "Purchase order value",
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
          const quantity = parseNumber(line["quantity"] ?? line["qty"]);
          const unitPrice = parseNumber(line["unitPrice"] ?? line["unit_price"] ?? line["price"]);
          const subtotal = quantity !== null && unitPrice !== null ? quantity * unitPrice : null;
          const amount = subtotal ?? parseNumber(line["amount"] ?? line["total"]);
          return [
            {
              itemNumber: String(line["itemNo"] ?? line["code"] ?? index + 1).padStart(3, "0"),
              description: String(line["description"] ?? line["title"] ?? line["name"] ?? "Item"),
              quantity: quantity === null ? "—" : String(quantity),
              unitPrice,
              taxRate: null,
              taxAmount: null,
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
          quantity !== null && unitPrice !== null ? quantity * unitPrice : parseNumber(parts[3]);
        const subtotal = quantity !== null && unitPrice !== null ? quantity * unitPrice : null;
        return {
          itemNumber: String(index + 1).padStart(3, "0"),
          description: parts[0] || line,
          quantity: quantity === null ? "—" : String(quantity),
          unitPrice,
          taxRate: null,
          taxAmount: null,
          amount: amount ?? subtotal,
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

function inferLegacyTaxRate(value: string, subtotal: number) {
  if (!subtotal || !value.trim()) return 0;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return 0;
    const legacyTax = parsed.reduce((sum, item) => {
      if (!item || typeof item !== "object") return sum;
      const line = item as Record<string, unknown>;
      const quantity = parseNumber(line["quantity"] ?? line["qty"]);
      const unitPrice = parseNumber(line["unitPrice"] ?? line["unit_price"] ?? line["price"]);
      const rate = parseNumber(line["taxRate"] ?? line["tax_rate"] ?? line["tax"]) ?? 0;
      if (quantity === null || unitPrice === null) return sum;
      return sum + (quantity * unitPrice * rate) / 100;
    }, 0);
    return (legacyTax / subtotal) * 100;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return 0;
  }
}

export function createTransactionDocument(
  moduleKey: string,
  record: DemoRecord,
  options: { settings?: DemoRecord[]; users?: DemoRecord[]; customers?: DemoRecord[] } = {},
): TransactionDocumentModel {
  const config = DOCUMENT_TITLES[moduleKey];
  if (!config) throw new Error(`No document format is configured for "${moduleKey}".`);
  const currency = record.currency || "UGX";
  const settings = options.settings ?? [];
  const settingValue = (title: string) =>
    String(
      settings.find(
        (setting) => setting.title === title && setting.status === "Active" && !setting.archived,
      )?.description ?? "",
    ).trim();
  const companyName = settingValue("Company name") || "Pureflex Systems Integration Ltd";
  const footerFields: [string, string][] = [
    ["Company", companyName],
    ["Location", "Location"],
    ["Address", "Address"],
    ["Phone", "Phone numbers"],
    ["Email", "Email"],
    ["Website", "Website"],
    ["TIN", "TIN"],
  ];
  const footerDetails = footerFields
    .map(([label, title]) => {
      const value = settingValue(title);
      return value ? `${label}: ${value}` : "";
    })
    .filter(Boolean);
  if (!settingValue("TIN")) footerDetails.push("TIN: Not set in Settings");
  const dueDateValue =
    moduleKey === "quotations" ? record["validityDate"] || record.dueDate : record.dueDate;
  const metadata = [
    { label: "Document date", value: formatDate(record.date) },
    ...(record.project ? [{ label: "Related project", value: record.project }] : []),
    ...(record["quotation"] ? [{ label: "Quotation reference", value: record["quotation"] }] : []),
    ...(record["customerOrder"] ? [{ label: "Customer PO", value: record["customerOrder"] }] : []),
    ...(record["lpo"] ? [{ label: "Supplier LPO", value: record["lpo"] }] : []),
    ...(record["supplierInvoiceNumber"]
      ? [{ label: "Supplier invoice no.", value: record["supplierInvoiceNumber"] }]
      : []),
    ...(record["paymentTerms"] ? [{ label: "Payment terms", value: record["paymentTerms"] }] : []),
    ...(record["paymentMethod"]
      ? [{ label: "Payment method", value: record["paymentMethod"] }]
      : []),
    ...(record["paymentReference"]
      ? [{ label: "Payment reference", value: record["paymentReference"] }]
      : []),
    ...(record["invoiceAllocation"]
      ? [{ label: "Related invoice", value: record["invoiceAllocation"] }]
      : []),
    ...(record["paymentAllocation"] !== undefined && record["paymentAllocation"] !== ""
      ? [
          {
            label: "Payments allocated",
            value: formatMoney(Number(record["paymentAllocation"]), currency),
          },
        ]
      : []),
    ...(record["discount"] !== undefined && record["discount"] !== ""
      ? [{ label: "Discount", value: formatMoney(Number(record["discount"]), currency) }]
      : []),
  ];

  const recipient = CUSTOMER_DOCUMENT_MODULES.has(moduleKey)
    ? (options.customers ?? []).find(
        (customer) =>
          customer.title === record.counterparty &&
          customer.status === "Active" &&
          !customer.archived,
      )
    : undefined;
  const recipientAddress =
    String(recipient?.location || recipient?.description || "")
      .split("·")[0]
      ?.trim() ?? "";
  const attention = CUSTOMER_DOCUMENT_MODULES.has(moduleKey)
    ? {
        title: String(moduleKey === "quotations" ? record["attentionTitle"] || "" : "").trim(),
        contact: String(record["recipientContact"] || recipient?.counterparty || "").trim(),
        location: String(record["recipientLocation"] || recipientAddress).trim(),
        email: String(record["recipientEmail"] || recipient?.owner || "").trim(),
      }
    : null;
  const lines = parseLineItems(recordValue(record, "lineItems"), Number(record.amount || 0));
  const subtotal = lines.reduce((sum, line) => sum + (line.amount ?? 0), 0);
  const taxRate =
    parseNumber(record["taxRate"]) ??
    inferLegacyTaxRate(recordValue(record, "lineItems"), subtotal);
  const taxAmount = (subtotal * taxRate) / 100;
  const owner = String(record.owner || "");
  const signer = (options.users ?? []).find(
    (user) => user.title === owner && user.status === "Active" && !user.archived,
  );
  const signature = String(signer?.["digitalSignature"] ?? "");

  return {
    companyName,
    footerDetails,
    title: config.title,
    number: record.reference,
    signerName: owner,
    signatureDataUrl: /^data:image\/png;base64,iVBORw0KGgo/i.test(signature) ? signature : "",
    counterpartyLabel: config.counterpartyLabel,
    counterparty: record.counterparty || record["recipient"] || "Not specified",
    attention,
    project: record.project,
    currency,
    subtotal,
    taxRate,
    taxAmount,
    amount: subtotal + taxAmount,
    amountLabel: config.amountLabel,
    date: formatDate(record.date),
    dueDate: formatDate(dueDateValue),
    dueDateLabel: config.dueDateLabel ?? "Due / required by",
    metadata,
    lines,
    notes: record.description,
    disclaimer: "Review all names, dates, amounts and terms before issuing this document.",
  };
}
