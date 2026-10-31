import { useSyncExternalStore } from "react";

export type DemoField = {
  key: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "date"
    | "number"
    | "select"
    | "email"
    | "checkbox"
    | "readonly"
    | "signature"
    | "projectUpdates";
  required?: boolean;
  options?: string[];
};

export type DemoRecord = {
  id: string;
  reference: string;
  title: string;
  counterparty: string;
  project: string;
  date: string;
  dueDate: string;
  amount: number;
  currency: string;
  status: string;
  owner: string;
  description: string;
  category: string;
  isRead: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  history: { action: string; actor: string; at: string; reason?: string; details?: string }[];
  [key: string]: string | number | boolean | DemoRecord["history"];
};

export type ProjectComment = {
  id: string;
  projectId: string;
  body: string;
  stage: string;
  actor: string;
  createdAt: string;
  taggedUser?: string;
  linkedRecords?: {
    moduleKey: string;
    moduleLabel: string;
    recordId: string;
    reference: string;
    title: string;
  }[];
};

export type ProjectCommentRecordLink = { moduleKey: string; recordId: string };

export type ProjectUpdate = {
  id: string;
  type: "Scope" | "Progress";
  status: string;
  text: string;
  createdAt: string;
};

export type DemoModule = {
  key: string;
  title: string;
  description: string;
  referencePrefix: string;
  columns: { key: keyof DemoRecord; label: string }[];
  fields: DemoField[];
  statuses: string[];
  seeds: Partial<DemoRecord>[];
  action?: "notification" | "document" | "settings" | "report" | "audit";
};

const defaultColumns: DemoModule["columns"] = [
  { key: "reference", label: "Reference" },
  { key: "title", label: "Name / description" },
  { key: "counterparty", label: "Customer / supplier" },
  { key: "date", label: "Date" },
  { key: "amount", label: "Amount" },
  { key: "status", label: "Status" },
];

const coreFields: DemoField[] = [
  { key: "reference", label: "Reference", required: true },
  { key: "title", label: "Name / description", required: true },
  { key: "counterparty", label: "Customer / supplier" },
  { key: "project", label: "Related project" },
  { key: "date", label: "Date", type: "date", required: true },
  { key: "dueDate", label: "Due date", type: "date" },
  { key: "amount", label: "Amount", type: "number" },
  { key: "currency", label: "Currency", type: "select", options: ["UGX", "USD", "EUR", "KES"] },
  { key: "status", label: "Status", type: "select", required: true },
  { key: "owner", label: "Responsible person" },
  { key: "category", label: "Category" },
  { key: "description", label: "Notes", type: "textarea" },
];

const transactionLineItemsField: DemoField = {
  key: "lineItems",
  label: "Line items (description, quantity and unit price)",
  type: "textarea",
  required: true,
};

const documentTaxRateField: DemoField = {
  key: "taxRate",
  label: "Document tax rate (%)",
  type: "number",
};

const customerRecipientFields: DemoField[] = [
  { key: "recipientLocation", label: "Customer location", required: true },
  { key: "recipientContact", label: "Customer contact", required: true },
  { key: "recipientEmail", label: "Customer email", type: "email", required: true },
];

const quotationAttentionFields: DemoField[] = [
  { key: "recipientLocation", label: "Attention location", required: true },
  { key: "recipientContact", label: "Attention contact", required: true },
  { key: "recipientEmail", label: "Attention email", type: "email", required: true },
];

const transactionDocumentModuleKeys = new Set([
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

const REFERENCE_FORMAT_MODULES = [
  ["projects", "Project"],
  ["issues", "Issue"],
  ["customers", "Customer"],
  ["suppliers", "Supplier"],
  ["quotations", "Quotation"],
  ["customer-orders", "Customer purchase order"],
  ["invoices", "Customer invoice"],
  ["receipts", "Receipt"],
  ["credit-notes", "Credit note"],
  ["supplier-invoices", "Supplier invoice"],
  ["lpos", "LPO / PO"],
  ["payment-vouchers", "Payment voucher"],
  ["refunds", "Refund"],
  ["deliveries", "Delivery note"],
  ["documents", "Document"],
  ["reports", "Report"],
  ["notifications", "Notification"],
  ["users", "User"],
] as const;

const projectSeeds = [
  {
    reference: "PRJ-2026-014",
    title: "Kampala HQ network upgrade",
    counterparty: "Acacia Health Group",
    date: "2026-07-12",
    dueDate: "2026-11-05",
    amount: 186_500_000,
    status: "In progress",
    owner: "Daniel Kato",
    description: "Network, Wi-Fi and structured cabling rollout across three floors.",
  },
  {
    reference: "PRJ-2026-012",
    title: "Jinja solar monitoring deployment",
    counterparty: "Lakeview Foods Ltd",
    date: "2026-06-03",
    dueDate: "2026-10-20",
    amount: 74_800_000,
    status: "At risk",
    owner: "Grace Namusoke",
    description: "Install and commission remote monitoring for the solar plant.",
  },
  {
    reference: "PRJ-2026-009",
    title: "Entebbe data centre refresh",
    counterparty: "Eastland Microfinance",
    date: "2026-04-18",
    dueDate: "2026-12-15",
    amount: 312_000_000,
    status: "Planning",
    owner: "Peter Okello",
    description: "Refresh compute, storage and backup infrastructure.",
  },
];

const commonSeeds = [
  {
    reference: "{P}-2026-014",
    title: "Kampala HQ network upgrade",
    counterparty: "Acacia Health Group",
    project: "Kampala HQ network upgrade",
    date: "2026-10-18",
    dueDate: "2026-11-05",
    amount: 18_650_000,
    currency: "UGX",
    status: "Awaiting review",
    owner: "Daniel Kato",
    description: "Structured cabling and Wi-Fi equipment phase 2.",
  },
  {
    reference: "{P}-2026-012",
    title: "Jinja solar monitoring deployment",
    counterparty: "Lakeview Foods Ltd",
    project: "Jinja solar monitoring deployment",
    date: "2026-10-16",
    dueDate: "2026-10-28",
    amount: 7_480_000,
    currency: "UGX",
    status: "Approved",
    owner: "Grace Namusoke",
    description: "Monitoring equipment and installation services.",
  },
  {
    reference: "{P}-2026-009",
    title: "Entebbe data centre refresh",
    counterparty: "Eastland Microfinance",
    project: "Entebbe data centre refresh",
    date: "2026-10-12",
    dueDate: "2026-10-30",
    amount: 12_000,
    currency: "USD",
    exchangeRate: 3_750,
    status: "Draft",
    owner: "Peter Okello",
    description: "Server and storage refresh procurement.",
  },
];

function withPrefix(prefix: string) {
  return commonSeeds.map((row, index) => ({
    ...row,
    reference: row.reference.replace("{P}", prefix),
    status: index === 0 ? "Awaiting review" : index === 1 ? "Approved" : "Draft",
  }));
}

function moduleConfig(
  key: string,
  title: string,
  description: string,
  referencePrefix: string,
  options: Partial<Pick<DemoModule, "columns" | "fields" | "statuses" | "seeds" | "action">> = {},
): DemoModule {
  const fields = options.fields ?? coreFields;
  return {
    key,
    title,
    description,
    referencePrefix,
    columns: options.columns ?? defaultColumns,
    fields:
      transactionDocumentModuleKeys.has(key) &&
      !fields.some((field) => field.key === "useDigitalSignature")
        ? [
            ...fields,
            { key: "useDigitalSignature", label: "Use digital signature", type: "checkbox" },
          ]
        : fields,
    statuses: options.statuses ?? [
      "Draft",
      "In progress",
      "Awaiting review",
      "Approved",
      "Completed",
      "On hold",
    ],
    seeds: options.seeds ?? withPrefix(referencePrefix),
    action: options.action,
  };
}

export const DEMO_MODULES: DemoModule[] = [
  moduleConfig(
    "projects",
    "Projects",
    "Plan delivery, ownership, budgets and deadlines across your project portfolio.",
    "PRJ",
    {
      columns: [
        { key: "reference", label: "Project reference" },
        { key: "title", label: "Project" },
        { key: "counterparty", label: "Customer" },
        { key: "dueDate", label: "Deadline" },
        { key: "status", label: "Status" },
        { key: "owner", label: "Lead" },
        { key: "amount", label: "Budget" },
      ],
      statuses: [
        "Planning",
        "In progress",
        "At risk",
        "On hold",
        "Completed",
        "Closed",
        "Cancelled",
      ],
      fields: [
        ...coreFields
          .map((field) => {
            const labels: Record<string, string> = {
              reference: "Project reference",
              title: "Project name",
              counterparty: "Customer (optional)",
              project: "Related project (optional)",
              date: "Start date",
              dueDate: "Deadline / expected completion",
              amount: "Estimated budget",
              status: "Project status",
              owner: "Responsible lead",
            };
            return {
              ...field,
              label: labels[field.key] ?? field.label,
              ...(field.key === "project" ? { type: "select" as const } : {}),
              ...(field.key === "owner" ? { type: "select" as const, required: true } : {}),
              ...(field.key === "dueDate" ? { required: true } : {}),
            };
          })
          .filter((field) => !["category", "description"].includes(field.key)),
        { key: "procurementReference", label: "Proc. Ref. No." },
        { key: "quotation", label: "Related quotation (optional)", type: "select" },
        {
          key: "scopeProgress",
          label: "Scope / progress history",
          type: "projectUpdates",
        },
      ],
      seeds: projectSeeds.map((seed) => ({
        ...seed,
        scopeProgress: JSON.stringify([
          {
            id: `seed-${seed.reference}-scope`,
            type: "Scope",
            status: seed.status,
            text: seed.description,
            createdAt: seed.date,
          },
        ]),
      })),
    },
  ),
  moduleConfig(
    "issues",
    "Project Issues",
    "Track project issues, resolution notes and linked evidence.",
    "ISS",
    {
      statuses: ["Open", "In progress", "Resolved", "Closed"],
      fields: coreFields.map((field) =>
        field.key === "description"
          ? { ...field, label: "Issue description / resolution notes" }
          : field,
      ),
      seeds: [
        {
          reference: "ISS-2026-018",
          title: "Long lead-time switch delivery",
          counterparty: "Kampala HQ network upgrade",
          project: "Kampala HQ network upgrade",
          date: "2026-10-21",
          status: "Open",
          owner: "Daniel Kato",
          description: "Supplier revised delivery date; confirm alternate stock.",
        },
        {
          reference: "ISS-2026-016",
          title: "Monitoring gateway intermittent link",
          counterparty: "Jinja solar monitoring deployment",
          project: "Jinja solar monitoring deployment",
          date: "2026-10-17",
          status: "In progress",
          owner: "Grace Namusoke",
          description: "Collect diagnostic logs during the next site visit.",
        },
      ],
    },
  ),
  moduleConfig(
    "customers",
    "Customers",
    "Maintain customer profiles, contacts, terms and linked business records.",
    "CUS",
    {
      statuses: ["Active", "Inactive"],
      columns: [
        { key: "reference", label: "Customer ID" },
        { key: "title", label: "Customer" },
        { key: "counterparty", label: "Contact" },
        { key: "date", label: "Added" },
        { key: "status", label: "Status" },
      ],
      fields: [
        { key: "reference", label: "Customer ID", required: true },
        { key: "title", label: "Customer name", required: true },
        { key: "counterparty", label: "Primary contact", required: true },
        { key: "location", label: "Location", required: true },
        { key: "date", label: "Date added", type: "date" },
        { key: "status", label: "Status", type: "select", options: ["Active", "Inactive"] },
        { key: "owner", label: "Email", type: "email", required: true },
        { key: "taxNumber", label: "Tax registration number" },
        { key: "bankDetails", label: "Banking details (demo only)" },
        { key: "description", label: "Address and notes", type: "textarea" },
      ],
      seeds: [
        {
          reference: "CUS-0018",
          title: "Acacia Health Group",
          counterparty: "Miriam Atim",
          location: "Kampala",
          date: "2025-03-08",
          status: "Active",
          owner: "miriam@acacia.ug",
          description: "Kampala · Net 30",
        },
        {
          reference: "CUS-0012",
          title: "Lakeview Foods Ltd",
          counterparty: "Isaac Muwanga",
          location: "Jinja",
          date: "2024-11-19",
          status: "Active",
          owner: "isaac@lakeview.ug",
          description: "Jinja · Net 14",
        },
        {
          reference: "CUS-0007",
          title: "Eastland Microfinance",
          counterparty: "Sarah Naki",
          location: "Entebbe",
          date: "2024-07-04",
          status: "Active",
          owner: "sarah@eastland.ug",
          description: "Entebbe · Net 30",
        },
      ],
    },
  ),
  moduleConfig(
    "suppliers",
    "Suppliers",
    "Maintain supplier profiles, payment terms, contacts and purchase history.",
    "SUP",
    {
      statuses: ["Active", "Inactive"],
      columns: [
        { key: "reference", label: "Supplier ID" },
        { key: "title", label: "Supplier" },
        { key: "counterparty", label: "Contact" },
        { key: "date", label: "Added" },
        { key: "status", label: "Status" },
      ],
      fields: [
        { key: "reference", label: "Supplier ID", required: true },
        { key: "title", label: "Supplier name", required: true },
        { key: "counterparty", label: "Primary contact" },
        { key: "date", label: "Date added", type: "date" },
        { key: "status", label: "Status", type: "select", options: ["Active", "Inactive"] },
        { key: "owner", label: "Email / telephone" },
        { key: "taxNumber", label: "Tax registration number" },
        { key: "bankDetails", label: "Banking details (demo only)" },
        { key: "description", label: "Address, tax and payment notes", type: "textarea" },
      ],
      seeds: [
        {
          reference: "SUP-0042",
          title: "Netlink Technologies Ltd",
          counterparty: "Michael Ssemanda",
          date: "2024-09-12",
          status: "Active",
          owner: "orders@netlink.ug",
          description: "Kampala · USD and UGX",
        },
        {
          reference: "SUP-0036",
          title: "SolarWorks East Africa",
          counterparty: "Rita Namutebi",
          date: "2024-05-21",
          status: "Active",
          owner: "sales@solarworks.ug",
          description: "Jinja · Net 30",
        },
        {
          reference: "SUP-0023",
          title: "OfficeLink Supplies",
          counterparty: "John Bukenya",
          date: "2023-12-02",
          status: "Active",
          owner: "info@officelink.ug",
          description: "Kampala · Net 14",
        },
      ],
    },
  ),
  moduleConfig(
    "quotations",
    "Quotations",
    "Prepare customer quotations with line items, discounts, taxes and revision history.",
    "QUO",
    {
      columns: [
        { key: "reference", label: "Quotation reference" },
        { key: "title", label: "Description" },
        { key: "counterparty", label: "Customer" },
        { key: "date", label: "Quotation date" },
        { key: "validityDate", label: "Valid until" },
        { key: "amount", label: "Quoted total" },
        { key: "status", label: "Status" },
      ],
      statuses: ["Draft", "Sent", "Accepted", "Declined", "Expired", "Awaiting review"],
      fields: [
        ...coreFields
          .filter((field) => !["dueDate", "amount", "category"].includes(field.key))
          .map((field) =>
            field.key === "project"
              ? {
                  ...field,
                  type: "select",
                  label: "Related project (optional)",
                }
              : field.key === "owner"
                ? { ...field, type: "select" as const }
                : field,
          ),
        ...quotationAttentionFields,
        { key: "validityDate", label: "Valid until", type: "date", required: true },
        {
          key: "exchangeRate",
          label: "Exchange rate to UGX (managed in settings)",
          type: "readonly",
        },
        transactionLineItemsField,
        documentTaxRateField,
        {
          key: "vatApplicable",
          label: "VAT",
          type: "select",
          options: ["Applicable", "Not applicable"],
        },
        { key: "termsConditions", label: "Terms & Conditions", type: "textarea" },
      ],
      seeds: withPrefix("QUO").map(({ dueDate, ...record }) => ({
        ...record,
        validityDate: dueDate,
      })),
    },
  ),
  moduleConfig(
    "customer-orders",
    "Customer Purchase Orders",
    "Track customer PO value, linked projects, invoiced totals and remaining value.",
    "CPO",
    {
      statuses: ["Open", "Partially invoiced", "Fully invoiced", "Closed"],
      fields: [
        ...coreFields,
        ...customerRecipientFields,
        transactionLineItemsField,
        documentTaxRateField,
        { key: "exchangeRate", label: "Exchange rate to UGX", type: "number" },
        { key: "invoicedValue", label: "Invoiced value", type: "number" },
        { key: "remainingValue", label: "Remaining value", type: "number" },
      ],
    },
  ),
  moduleConfig(
    "invoices",
    "Customer Invoices",
    "Manage customer billing, due dates, allocations and outstanding balances.",
    "INV",
    {
      fields: [
        ...coreFields
          .filter((field) => field.key !== "category")
          .map((field) =>
            field.key === "amount" || field.key === "dueDate"
              ? { ...field, required: true }
              : field.key === "project"
                ? { ...field, label: "Project", type: "select" as const }
                : field.key === "owner"
                  ? { ...field, type: "select" as const }
                  : field,
          ),
        ...customerRecipientFields,
        { key: "procurementReference", label: "Proc. Ref. No." },
        transactionLineItemsField,
        { key: "customerOrder", label: "Customer purchase order", type: "select" },
        { key: "lpo", label: "Linked LPO / PO", type: "select" },
        { key: "paymentTerms", label: "Payment terms" },
        { key: "termsConditions", label: "Terms & Conditions", type: "textarea" },
        { key: "discount", label: "Document discount", type: "number" },
        documentTaxRateField,
        { key: "exchangeRate", label: "Exchange rate to UGX", type: "readonly" },
        { key: "taxInclusive", label: "Prices include tax", type: "checkbox" },
        { key: "paymentsAllocated", label: "Payments allocated", type: "number" },
        { key: "outstandingBalance", label: "Outstanding balance", type: "readonly" },
      ],
      statuses: [
        "Draft",
        "Awaiting review",
        "Unpaid",
        "Partially paid",
        "Paid",
        "Overdue",
        "Voided",
      ],
      seeds: [
        {
          reference: "INV-2026-071",
          title: "Network upgrade — milestone 2",
          counterparty: "Acacia Health Group",
          project: "Kampala HQ network upgrade",
          date: "2026-09-18",
          dueDate: "2026-10-18",
          amount: 42_500_000,
          status: "Overdue",
          owner: "Rita Namutebi",
          description: "Milestone 2 equipment and installation.",
        },
        {
          reference: "INV-2026-068",
          title: "Solar monitoring equipment",
          counterparty: "Lakeview Foods Ltd",
          project: "Jinja solar monitoring deployment",
          date: "2026-10-04",
          dueDate: "2026-11-03",
          amount: 18_700_000,
          status: "Partially paid",
          owner: "Rita Namutebi",
          description: "Invoice total before receipt allocations.",
        },
        {
          reference: "INV-2026-064",
          title: "Data centre assessment",
          counterparty: "Eastland Microfinance",
          project: "Entebbe data centre refresh",
          date: "2026-10-20",
          dueDate: "2026-11-19",
          amount: 9_200_000,
          status: "Unpaid",
          owner: "Rita Namutebi",
          description: "Assessment and design services.",
        },
      ],
    },
  ),
  moduleConfig(
    "receipts",
    "Customer Receipts",
    "Record receipts and advances, then allocate them to customer invoices.",
    "RCT",
    {
      statuses: [],
      columns: defaultColumns.filter((column) => column.key !== "status"),
      fields: [
        ...coreFields.filter(
          (field) => !["category", "dueDate", "amount", "status"].includes(field.key),
        ),
        ...customerRecipientFields,
        transactionLineItemsField,
        documentTaxRateField,
        {
          key: "paymentMethod",
          label: "Payment method",
          type: "select",
          options: ["Bank transfer", "Mobile money", "Cash", "Cheque", "Other"],
        },
        { key: "invoiceAllocation", label: "Related invoice", type: "select" },
        { key: "outstandingBalance", label: "Outstanding balance", type: "readonly" },
      ],
      seeds: [
        {
          reference: "RCT-2026-031",
          title: "Milestone 1 payment",
          counterparty: "Acacia Health Group",
          project: "Kampala HQ network upgrade",
          date: "2026-10-12",
          amount: 25_000_000,
          owner: "Rita Namutebi",
          description: "Bank transfer · allocated to INV-2026-071.",
        },
        {
          reference: "RCT-2026-029",
          title: "Advance deposit",
          counterparty: "Lakeview Foods Ltd",
          project: "Jinja solar monitoring deployment",
          date: "2026-10-10",
          amount: 5_000_000,
          owner: "Rita Namutebi",
          description: "Customer advance awaiting invoice allocation.",
        },
      ],
    },
  ),
  moduleConfig(
    "credit-notes",
    "Credit Notes",
    "Adjust customer invoice balances while preserving original invoice history.",
    "CRN",
    {
      statuses: ["Draft", "Awaiting review", "Approved", "Applied", "Void"],
      fields: [
        ...coreFields.map((field) =>
          field.key === "amount" ? { ...field, required: true } : field,
        ),
        ...customerRecipientFields,
        transactionLineItemsField,
        documentTaxRateField,
        { key: "exchangeRate", label: "Exchange rate to UGX", type: "number" },
        { key: "originalInvoice", label: "Original invoice", required: true },
        { key: "reason", label: "Credit note reason", type: "textarea", required: true },
        { key: "cashRefund", label: "Cash refund required", type: "checkbox" },
      ],
    },
  ),
  moduleConfig(
    "supplier-invoices",
    "Supplier Invoices",
    "Track supplier bills, due dates, payment allocations and payables.",
    "SIN",
    {
      statuses: ["Draft", "Awaiting review", "Unpaid", "Partially paid", "Paid", "Overdue"],
      fields: [
        ...coreFields.map((field) =>
          field.key === "amount" || field.key === "dueDate" ? { ...field, required: true } : field,
        ),
        transactionLineItemsField,
        documentTaxRateField,
        { key: "exchangeRate", label: "Exchange rate to UGX", type: "number" },
        { key: "supplierInvoiceNumber", label: "Supplier invoice number", required: true },
        { key: "lpo", label: "Linked supplier LPO" },
        { key: "paymentAllocation", label: "Payment allocation", type: "number" },
        { key: "outstandingBalance", label: "Outstanding balance", type: "number" },
      ],
      seeds: [
        {
          reference: "SIN-2026-044",
          title: "Switches and fibre uplinks",
          counterparty: "Netlink Technologies Ltd",
          project: "Kampala HQ network upgrade",
          date: "2026-09-25",
          dueDate: "2026-10-25",
          amount: 13_400_000,
          status: "Overdue",
          owner: "Rita Namutebi",
        },
        {
          reference: "SIN-2026-041",
          title: "Solar gateway hardware",
          counterparty: "SolarWorks East Africa",
          project: "Jinja solar monitoring deployment",
          date: "2026-10-05",
          dueDate: "2026-11-04",
          amount: 8_250_000,
          status: "Unpaid",
          owner: "Rita Namutebi",
        },
      ],
    },
  ),
  moduleConfig(
    "lpos",
    "LPO & PO",
    "Create local purchase orders (LPO) or purchase orders (PO), then track quantities and commitments.",
    "LPO",
    {
      statuses: ["Draft", "Sent", "Partially received", "Received", "Closed", "Cancelled"],
      fields: [
        {
          key: "orderType",
          label: "Order type",
          type: "select",
          options: ["LPO", "PO"],
          required: true,
        },
        ...coreFields
          .filter((field) => !["category", "amount"].includes(field.key))
          .map((field) =>
            field.key === "owner"
              ? { ...field, type: "select" as const, label: "Authorised by" }
              : field.key === "dueDate"
                ? { ...field, label: "Due / required date" }
                : field,
          ),
        transactionLineItemsField,
        documentTaxRateField,
        { key: "termsConditions", label: "Terms & Conditions", type: "textarea" },
        { key: "orderedQuantity", label: "Quantity ordered", type: "number" },
        { key: "receivedQuantity", label: "Quantity received", type: "number" },
        { key: "remainingQuantity", label: "Quantity remaining", type: "number" },
        { key: "commitmentStatus", label: "Budget commitment status" },
      ],
    },
  ),
  moduleConfig(
    "payment-vouchers",
    "Payment Vouchers",
    "Record supplier payments, project expenses, reimbursements and other disbursements.",
    "PV",
    {
      statuses: ["Draft", "Awaiting review", "Approved", "Paid", "Rejected", "Void"],
      fields: [
        ...coreFields
          .filter((field) => field.key !== "category")
          .map((field) =>
            field.key === "amount"
              ? { ...field, required: true }
              : field.key === "owner"
                ? { ...field, type: "select" as const }
                : field,
          ),
        transactionLineItemsField,
        documentTaxRateField,
        { key: "recipient", label: "Payee / recipient", required: true },
        { key: "purpose", label: "Payment purpose", required: true },
        {
          key: "paymentMethod",
          label: "Payment method",
          type: "select",
          options: ["Bank transfer", "Mobile money", "Cash", "Cheque", "Other"],
        },
        { key: "paymentReference", label: "Bank / mobile money reference" },
      ],
      seeds: [
        {
          reference: "PV-2026-042",
          title: "Fibre installation materials",
          counterparty: "Netlink Technologies Ltd",
          project: "Kampala HQ network upgrade",
          date: "2026-10-22",
          amount: 4_250_000,
          status: "Awaiting review",
          owner: "Rita Namutebi",
          recipient: "Netlink Technologies Ltd",
          purpose: "Project materials",
        },
        {
          reference: "PV-2026-038",
          title: "Field travel reimbursement",
          counterparty: "Daniel Kato",
          project: "Jinja solar monitoring deployment",
          date: "2026-10-17",
          amount: 680_000,
          status: "Paid",
          owner: "Miriam Atim",
          recipient: "Daniel Kato",
          purpose: "Staff reimbursement",
        },
      ],
    },
  ),
  moduleConfig(
    "refunds",
    "Customer Refunds",
    "Track refund requests separately from outgoing payment vouchers.",
    "REF",
    {
      statuses: ["Draft", "Awaiting review", "Approved", "Paid", "Rejected"],
      fields: [
        ...coreFields.map((field) =>
          field.key === "amount" ? { ...field, required: true } : field,
        ),
        ...customerRecipientFields,
        transactionLineItemsField,
        documentTaxRateField,
        { key: "exchangeRate", label: "Exchange rate to UGX", type: "number" },
        { key: "sourceReceipt", label: "Original receipt / advance" },
        { key: "sourceInvoice", label: "Original invoice" },
        { key: "reason", label: "Refund reason", type: "textarea", required: true },
        { key: "paymentVoucher", label: "Outgoing payment voucher" },
      ],
    },
  ),
  moduleConfig(
    "deliveries",
    "Delivery Notes",
    "Track incoming and outgoing deliveries, quantities and proof of receipt.",
    "DN",
    {
      statuses: ["Planned", "In transit", "Partially delivered", "Delivered", "Cancelled"],
      fields: [
        ...coreFields
          .filter((field) => !["category", "amount"].includes(field.key))
          .map((field) => (field.key === "owner" ? { ...field, type: "select" as const } : field)),
        ...customerRecipientFields,
        { key: "procurementReference", label: "Proc. Ref. No." },
        { key: "lpo", label: "Linked LPO / PO", type: "select" },
        transactionLineItemsField,
        documentTaxRateField,
        {
          key: "direction",
          label: "Direction",
          type: "select",
          options: ["Outgoing to customer", "Incoming from supplier"],
          required: true,
        },
        { key: "recipient", label: "Recipient / supplier" },
        { key: "proofOfReceipt", label: "Proof of receipt notes", type: "textarea" },
      ],
    },
  ),
  moduleConfig(
    "documents",
    "Documents & Attachments",
    "Find records and evidence linked to projects and transactions.",
    "DOC",
    {
      action: "document",
      statuses: ["Available", "Metadata only", "Archived"],
      columns: [
        { key: "reference", label: "File reference" },
        { key: "title", label: "Document" },
        { key: "category", label: "Type" },
        { key: "counterparty", label: "Linked record" },
        { key: "date", label: "Uploaded" },
        { key: "owner", label: "Uploaded by" },
      ],
      fields: [
        { key: "reference", label: "File reference" },
        { key: "title", label: "Document name", required: true },
        { key: "category", label: "Document type", required: true },
        { key: "counterparty", label: "Linked record" },
        { key: "date", label: "Upload date", type: "date" },
        { key: "owner", label: "Uploaded by" },
        { key: "description", label: "Notes", type: "textarea" },
      ],
      seeds: [
        {
          reference: "DOC-2026-118",
          title: "Network floor plan — Rev B.pdf",
          category: "Project drawing",
          counterparty: "PRJ-2026-014 · Kampala HQ network upgrade",
          date: "2026-10-22",
          owner: "Daniel Kato",
          status: "Available",
        },
        {
          reference: "DOC-2026-104",
          title: "Supplier quotation — switches.pdf",
          category: "Supplier quotation",
          counterparty: "LPO-2026-008 · Netlink Technologies",
          date: "2026-10-19",
          owner: "Rita N.",
          status: "Available",
        },
      ],
    },
  ),
  moduleConfig(
    "reports",
    "Reports & Exports",
    "Review financial and operational summaries and export the currently filtered data.",
    "RPT",
    {
      action: "report",
      statuses: ["Ready", "Needs review"],
      seeds: [
        {
          reference: "RPT-01",
          title: "Receivables ageing",
          category: "Finance",
          date: "2026-10-24",
          status: "Ready",
          description: "Open customer invoice balances by ageing bucket.",
        },
        {
          reference: "RPT-02",
          title: "Project budget vs actual",
          category: "Projects",
          date: "2026-10-24",
          status: "Ready",
          description: "Approved project budget, actual costs and remaining commitments.",
        },
        {
          reference: "RPT-03",
          title: "Supplier payables",
          category: "Finance",
          date: "2026-10-24",
          status: "Ready",
          description: "Open supplier invoices, due dates and allocated payments.",
        },
      ],
    },
  ),
  moduleConfig(
    "notifications",
    "Notifications",
    "In-app alerts for deadlines, issues and finance.",
    "NTF",
    {
      action: "notification",
      statuses: ["Unread", "Read"],
      columns: [
        { key: "title", label: "Notification" },
        { key: "category", label: "Type" },
        { key: "counterparty", label: "Related record" },
        { key: "date", label: "Received" },
        { key: "status", label: "Read status" },
      ],
      fields: [
        { key: "title", label: "Notification", required: true },
        { key: "category", label: "Type" },
        { key: "counterparty", label: "Related record" },
        { key: "date", label: "Received", type: "date" },
        { key: "description", label: "Details", type: "textarea" },
      ],
      seeds: [
        {
          title: "Project deadline approaching",
          category: "Deadline",
          counterparty: "PRJ-2026-014 · 12 days remaining",
          date: "2026-10-24",
          status: "Unread",
          isRead: false,
          description: "Kampala HQ network upgrade is due on 05/11/2026.",
        },
        {
          title: "Issue assigned",
          category: "Issue",
          counterparty: "ISS-2026-018 · PRJ-2026-014",
          date: "2026-10-21",
          status: "Unread",
          isRead: false,
          description: "Long lead-time switch delivery needs review.",
        },
        {
          title: "Payment voucher needs review",
          category: "Finance",
          counterparty: "PV-2026-042",
          date: "2026-10-20",
          status: "Read",
          isRead: true,
          description: "A project expense voucher needs attention.",
        },
      ],
    },
  ),
  moduleConfig(
    "users",
    "User Management",
    "Manage user profiles, business roles, team assignments and access status.",
    "USR",
    {
      statuses: ["Active", "Invitation pending", "Deactivated"],
      columns: [
        { key: "reference", label: "User ID" },
        { key: "title", label: "Name" },
        { key: "counterparty", label: "Email" },
        { key: "category", label: "Business role" },
        { key: "status", label: "Access" },
        { key: "date", label: "Last active" },
      ],
      fields: [
        { key: "reference", label: "User ID" },
        { key: "title", label: "Full name", required: true },
        { key: "counterparty", label: "Email", type: "email", required: true },
        { key: "jobTitle", label: "Job title", required: true },
        {
          key: "category",
          label: "Business role",
          type: "select",
          required: true,
          options: ["Executive Manager", "Finance", "Technical", "System Administrator"],
        },
        { key: "department", label: "Department / team" },
        { key: "phone", label: "Contact number", required: true },
        { key: "responsibilities", label: "Responsibilities", type: "textarea" },
        { key: "permissions", label: "Access notes", type: "textarea" },
        {
          key: "digitalSignature",
          label: "Digital signature image (PNG only)",
          type: "signature",
        },
        {
          key: "status",
          label: "Access status",
          type: "select",
          required: true,
          options: ["Active", "Invitation pending", "Deactivated"],
        },
        { key: "date", label: "Last active", type: "date" },
      ],
      seeds: [
        {
          reference: "USR-001",
          title: "Miriam Atim",
          counterparty: "miriam@pureflex.ug",
          category: "Executive Manager",
          department: "Management",
          responsibilities: "Portfolio oversight and project delivery",
          permissions: "Executive overview and project management",
          status: "Active",
          date: "2026-10-24",
        },
        {
          reference: "USR-002",
          title: "Rita Namutebi",
          counterparty: "rita@pureflex.ug",
          category: "Finance",
          department: "Finance",
          responsibilities: "Billing, receipts and supplier payments",
          permissions: "Finance registers and payment management",
          status: "Active",
          date: "2026-10-23",
        },
        {
          reference: "USR-003",
          title: "Daniel Kato",
          counterparty: "daniel@pureflex.ug",
          category: "Technical",
          department: "Projects",
          responsibilities: "Project delivery and issue resolution",
          permissions: "Projects, issues and delivery",
          status: "Active",
          date: "2026-10-22",
        },
        {
          reference: "USR-004",
          title: "Grace Namusoke",
          counterparty: "grace@pureflex.ug",
          category: "Technical",
          department: "Projects",
          responsibilities: "Solar and energy project delivery",
          permissions: "Project delivery and issue updates",
          status: "Active",
          date: "2026-10-21",
        },
        {
          reference: "USR-005",
          title: "Peter Okello",
          counterparty: "peter@pureflex.ug",
          category: "Technical",
          department: "Projects",
          responsibilities: "Data centre project delivery",
          permissions: "Project delivery and issue updates",
          status: "Active",
          date: "2026-10-20",
        },
      ],
    },
  ),
  moduleConfig(
    "settings",
    "System Settings",
    "Manage local demo configuration for company details, localization, finance and workflow.",
    "SET",
    {
      action: "settings",
      statuses: ["Active", "Inactive"],
      columns: [
        { key: "category", label: "Setting group" },
        { key: "title", label: "Setting" },
        { key: "description", label: "Current value" },
        { key: "status", label: "Status" },
      ],
      fields: [
        {
          key: "category",
          label: "Setting group",
          type: "select",
          required: true,
          options: [
            "Company profile",
            "Localization",
            "Finance",
            "Numbering",
            "Projects",
            "Notifications",
            "Security",
          ],
        },
        { key: "title", label: "Setting", required: true },
        { key: "description", label: "Current value", type: "textarea", required: true },
        { key: "owner", label: "Description / effect", type: "textarea" },
        { key: "status", label: "Status", type: "select", options: ["Active", "Inactive"] },
      ],
      seeds: [
        {
          category: "Company profile",
          title: "Company name",
          description: "Pureflex Systems Integration Ltd",
          owner: "Registered company display name",
          status: "Active",
        },
        {
          category: "Company profile",
          title: "Location",
          description: "",
          owner: "Company location shown in document footers",
          status: "Active",
        },
        {
          category: "Company profile",
          title: "Address",
          description: "",
          owner: "Registered or postal address shown in document footers",
          status: "Active",
        },
        {
          category: "Company profile",
          title: "Phone numbers",
          description: "",
          owner: "Company contact numbers shown in document footers",
          status: "Active",
        },
        {
          category: "Company profile",
          title: "Email",
          description: "",
          owner: "Company email shown in document footers",
          status: "Active",
        },
        {
          category: "Company profile",
          title: "Website",
          description: "",
          owner: "Company website shown in document footers",
          status: "Active",
        },
        {
          category: "Company profile",
          title: "TIN",
          description: "",
          owner: "Company tax identification number shown below the logo on documents",
          status: "Active",
        },
        {
          category: "Localization",
          title: "Base currency",
          description: "UGX · Uganda Shilling",
          owner: "Base currency used for local demo summaries",
          status: "Active",
        },
        {
          category: "Finance",
          title: "Bank account name",
          description: "Pureflex Systems Integration Ltd",
          owner: "Account name shown in document bank details",
          status: "Active",
        },
        {
          category: "Finance",
          title: "A/C",
          description: "310002224",
          owner: "Account number shown in document bank details",
          status: "Active",
        },
        {
          category: "Finance",
          title: "Branch",
          description: "MAPEERA BRANCH",
          owner: "Bank branch shown in document bank details",
          status: "Active",
        },
        {
          category: "Finance",
          title: "SWIFT",
          description: "CERBUGKA",
          owner: "SWIFT code shown in document bank details",
          status: "Active",
        },
        {
          category: "Finance",
          title: "Exchange rate (UGX to UGX)",
          description: "1",
          owner: "UGX per 1 UGX; used for quotations.",
          status: "Active",
        },
        {
          category: "Finance",
          title: "Exchange rate (USD to UGX)",
          description: "3750",
          owner: "UGX per 1 USD; used for quotations.",
          status: "Active",
        },
        {
          category: "Finance",
          title: "Exchange rate (EUR to UGX)",
          description: "Not configured",
          owner: "Set UGX per 1 EUR before creating a EUR quotation.",
          status: "Active",
        },
        {
          category: "Finance",
          title: "Exchange rate (KES to UGX)",
          description: "Not configured",
          owner: "Set UGX per 1 KES before creating a KES quotation.",
          status: "Active",
        },
        {
          category: "Localization",
          title: "Time zone and date format",
          description: "EAT (UTC+3) · DD/MM/YYYY",
          owner: "Display timezone and date format",
          status: "Active",
        },
        {
          category: "Finance",
          title: "Default quotation validity",
          description: "30 calendar days",
          owner: "Default period for customer quotations",
          status: "Active",
        },
        {
          category: "Projects",
          title: "Deadline warning",
          description: "7 days before due date",
          owner: "Local dashboard deadline warning",
          status: "Active",
        },
        {
          category: "Finance",
          title: "Default tax rate",
          description: "18%",
          owner: "Illustrative demo value only",
          status: "Active",
        },
        ...REFERENCE_FORMAT_MODULES.map(([key, label]) => ({
          category: "Numbering",
          title: `Reference format · ${key}`,
          description: "{PREFIX}-{YYYY}-{SEQ}",
          owner: `${label} reference template. Use {PREFIX}, {YYYY}, and {SEQ} (3-digit sequence).`,
          status: "Active",
        })),
        {
          category: "Projects",
          title: "Default project statuses",
          description: "Planning, In progress, At risk, On hold, Completed, Cancelled",
          owner: "Statuses available in the project form",
          status: "Active",
        },
        {
          category: "Notifications",
          title: "In-app notifications",
          description: "Enabled",
          owner: "Local demo notifications only",
          status: "Active",
        },
        {
          category: "Security",
          title: "Session access",
          description: "Demo user · no authentication",
          owner: "Authentication must be connected before production use",
          status: "Active",
        },
      ],
    },
  ),
  moduleConfig(
    "audit",
    "Audit History",
    "Review who changed business records, when, and why.",
    "AUD",
    {
      action: "audit",
      statuses: ["Recorded"],
      columns: [
        { key: "date", label: "Timestamp (EAT)" },
        { key: "owner", label: "Actor" },
        { key: "category", label: "Action" },
        { key: "counterparty", label: "Record" },
        { key: "description", label: "Details" },
      ],
      fields: [
        { key: "date", label: "Timestamp (EAT)", type: "date", required: true },
        { key: "owner", label: "Actor", required: true },
        { key: "category", label: "Action", required: true },
        { key: "counterparty", label: "Record reference", required: true },
        { key: "title", label: "Summary", required: true },
        { key: "description", label: "Details", type: "textarea" },
      ],
      seeds: [
        {
          date: "2026-10-24T08:32:00+03:00",
          owner: "Miriam Atim",
          category: "Invoice updated",
          counterparty: "INV-2026-071",
          title: "Invoice due date changed",
          description:
            "Due date changed from 20/10/2026 to 30/10/2026. Reason: customer PO confirmation.",
          status: "Recorded",
        },
        {
          date: "2026-10-23T16:14:00+03:00",
          owner: "Rita Namutebi",
          category: "Voucher submitted",
          counterparty: "PV-2026-042",
          title: "Payment voucher submitted for review",
          description: "Project purchase · UGX 4,250,000.",
          status: "Recorded",
        },
        {
          date: "2026-10-22T11:05:00+03:00",
          owner: "Daniel Kato",
          category: "Project progress",
          counterparty: "PRJ-2026-014",
          title: "Status updated",
          description: "Updated status to In progress.",
          status: "Recorded",
        },
      ],
    },
  ),
];

export const DEMO_STORAGE_KEY = "pureflex-erp-demo:v1";
const PROJECT_COMMENTS_STORAGE_KEY = "pureflex-erp-project-comments:v1";

function currentIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function makeSeedRecord(module: DemoModule, seed: Partial<DemoRecord>, index: number): DemoRecord {
  const now = new Date().toISOString();
  return {
    id: `${module.key}-${index + 1}`,
    reference:
      seed.reference ?? `${module.referencePrefix}-2026-${String(index + 1).padStart(3, "0")}`,
    title: seed.title ?? `${module.title} example record`,
    counterparty: seed.counterparty ?? "",
    project: seed.project ?? "",
    date: seed.date ?? currentIsoDate(),
    dueDate: seed.dueDate ?? "",
    amount: seed.amount ?? 0,
    currency: seed.currency ?? "UGX",
    exchangeRate:
      seed.exchangeRate ?? (seed.currency === undefined || seed.currency === "UGX" ? 1 : 0),
    status: module.key === "receipts" ? "" : (seed.status ?? module.statuses[0] ?? "Draft"),
    owner: seed.owner ?? "Miriam Atim",
    description: seed.description ?? "",
    category: seed.category ?? "",
    isRead: seed.isRead ?? true,
    archived: false,
    createdAt: now,
    updatedAt: now,
    history: [{ action: "Created in demo workspace", actor: "Miriam Atim", at: now }],
    ...seed,
    id: `${module.key}-${index + 1}`,
  } as DemoRecord;
}

function createInitialState(): Record<string, DemoRecord[]> {
  return Object.fromEntries(
    DEMO_MODULES.map((module) => [
      module.key,
      module.seeds.map((seed, index) => makeSeedRecord(module, seed, index)),
    ]),
  );
}

const serverState = createInitialState();
let recordsByModule = serverState;
let loadedFromStorage = false;
let projectCommentsById: Record<string, ProjectComment[]> = {};
let loadedProjectComments = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function loadStoredState() {
  if (loadedFromStorage || typeof window === "undefined") return;
  loadedFromStorage = true;
  const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
  if (!raw) return;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Stored demo data has an invalid format.");
    }
    const initialState = createInitialState();
    const storedState = parsed as Record<string, DemoRecord[]>;
    const storedModules = Object.fromEntries(
      Object.entries(storedState).filter(([moduleKey]) => moduleKey !== "approvals"),
    ) as Record<string, DemoRecord[]>;
    const bankSettingTitleMap: Record<string, string> = {
      "Bank account number": "A/C",
      "Bank branch": "Branch",
      "Bank SWIFT code": "SWIFT",
    };
    const storedSettings = Array.isArray(storedState.settings)
      ? storedState.settings
          .map((setting) => ({
            ...setting,
            title: bankSettingTitleMap[setting.title] ?? setting.title,
          }))
          .filter(
            (setting) =>
              ![
                "Project reference format",
                "Customer invoice format",
                "Invoice review threshold",
              ].includes(setting.title) && setting.category !== "Approvals",
          )
      : [];
    recordsByModule = {
      ...initialState,
      ...storedModules,
      ...(Array.isArray(storedModules.notifications)
        ? {
            notifications: storedModules.notifications.filter(
              (notification) => notification.category !== "Approval",
            ),
          }
        : {}),
      settings: [
        ...storedSettings,
        ...(initialState.settings ?? []).filter(
          (setting) =>
            !storedSettings.some((stored) => stored.title === setting.title) &&
            ![
              "Project reference format",
              "Customer invoice format",
              "Invoice review threshold",
            ].includes(setting.title) &&
            setting.category !== "Approvals",
        ),
      ],
    };
  } catch (error) {
    console.error("Unable to load saved demo data; starting with sample records.", error);
    recordsByModule = createInitialState();
  }
}

function persistAndNotify() {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(recordsByModule));
  }
  notify();
}

function loadProjectComments() {
  if (loadedProjectComments || typeof window === "undefined") return;
  loadedProjectComments = true;
  const raw = window.localStorage.getItem(PROJECT_COMMENTS_STORAGE_KEY);
  if (!raw) return;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Stored project comments have an invalid format.");
    }
    projectCommentsById = parsed as Record<string, ProjectComment[]>;
  } catch (error) {
    console.error("Unable to load saved project comments; starting with no comments.", error);
    projectCommentsById = {};
  }
}

export function useProjectComments(projectId: string) {
  const comments = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => getProjectComments(projectId),
    () => EMPTY_PROJECT_COMMENTS,
  );
  return comments;
}

const EMPTY_PROJECT_COMMENTS: ProjectComment[] = [];

export function getProjectComments(projectId: string) {
  loadProjectComments();
  return projectCommentsById[projectId] ?? EMPTY_PROJECT_COMMENTS;
}

export function addProjectComment(
  projectId: string,
  body: string,
  taggedUser?: string,
  recordLinks: ProjectCommentRecordLink[] = [],
) {
  loadStoredState();
  loadProjectComments();
  const project = (recordsByModule.projects ?? []).find((record) => record.id === projectId);
  if (!project || project.archived) {
    throw new Error("Comments can only be added to an active project.");
  }
  const tagged = taggedUser?.trim();
  if (
    tagged &&
    !(recordsByModule.users ?? []).some(
      (user) => user.title === tagged && user.status === "Active" && !user.archived,
    )
  ) {
    throw new Error("Choose an active user to tag in the project comment.");
  }
  const linkableModules = [
    ["issues", "Issue"],
    ["quotations", "Quotation"],
    ["customer-orders", "Customer purchase order"],
    ["invoices", "Customer invoice"],
    ["receipts", "Receipt"],
    ["supplier-invoices", "Supplier invoice"],
    ["lpos", "LPO & PO"],
    ["payment-vouchers", "Payment voucher"],
    ["credit-notes", "Credit note"],
    ["refunds", "Refund"],
    ["deliveries", "Delivery note"],
    ["documents", "File"],
  ] as const;
  const links = [
    ...new Map(recordLinks.map((link) => [`${link.moduleKey}:${link.recordId}`, link])).values(),
  ];
  const linkedRecords = links.map((link) => {
    const module = linkableModules.find(([moduleKey]) => moduleKey === link.moduleKey);
    if (!module) throw new Error("Choose a supported project-related record to tag.");
    const relatedRecord = (recordsByModule[link.moduleKey] ?? []).find(
      (record) => record.id === link.recordId && !record.archived,
    );
    if (!relatedRecord) throw new Error("A tagged project record is unavailable or archived.");
    const isRelated =
      relatedRecord.project === project.title ||
      relatedRecord.project === project.reference ||
      relatedRecord.counterparty === project.title ||
      (link.moduleKey === "documents" &&
        (relatedRecord.counterparty.includes(project.title) ||
          relatedRecord.counterparty.includes(project.reference)));
    if (!isRelated) throw new Error("Tagged records must be linked to this project.");
    return {
      moduleKey: link.moduleKey,
      moduleLabel: module[1],
      recordId: relatedRecord.id,
      reference: relatedRecord.reference,
      title: relatedRecord.title,
    };
  });
  const text = body.trim();
  if (!text) throw new Error("A project comment cannot be empty.");
  const comment: ProjectComment = {
    id: createId("comment"),
    projectId,
    body: text,
    stage: project.status,
    actor: "Miriam Atim",
    createdAt: new Date().toISOString(),
    ...(tagged ? { taggedUser: tagged } : {}),
    ...(linkedRecords.length ? { linkedRecords } : {}),
  };
  projectCommentsById = {
    ...projectCommentsById,
    [projectId]: [...(projectCommentsById[projectId] ?? []), comment],
  };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(PROJECT_COMMENTS_STORAGE_KEY, JSON.stringify(projectCommentsById));
  }
  appendAudit({
    action: "Project comment added",
    reference: project.reference,
    title: project.title,
    description: `${comment.stage}: ${comment.body}${
      linkedRecords.length
        ? ` · Related: ${linkedRecords.map((record) => record.reference).join(", ")}`
        : ""
    }`,
    at: comment.createdAt,
  });
  persistAndNotify();
  return comment;
}

function createId(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
}

function appendAudit(event: {
  action: string;
  reference: string;
  title: string;
  description: string;
  at: string;
  reason?: string;
}) {
  const module = DEMO_MODULES.find((item) => item.key === "audit");
  if (!module) return;
  const record = makeSeedRecord(
    module,
    {
      reference: createId("AUD"),
      title: event.title,
      category: event.action,
      counterparty: event.reference,
      description: event.reason
        ? `${event.description} Reason: ${event.reason}`
        : event.description,
      owner: "Miriam Atim",
      date: event.at,
      status: "Recorded",
    },
    0,
  );
  recordsByModule = {
    ...recordsByModule,
    audit: [record, ...(recordsByModule.audit ?? [])],
  };
}

function appendIssueNotification(
  title: string,
  description: string,
  issue: DemoRecord,
  at: string,
) {
  const module = DEMO_MODULES.find((item) => item.key === "notifications");
  if (!module) return;
  const record = makeSeedRecord(
    module,
    {
      title,
      category: "Issue",
      counterparty: `${issue.reference} · ${issue.project || issue.counterparty}`,
      description,
      date: at,
      status: "Unread",
      isRead: false,
    },
    0,
  );
  recordsByModule = {
    ...recordsByModule,
    notifications: [record, ...(recordsByModule.notifications ?? [])],
  };
}

function getSnapshot() {
  loadStoredState();
  return recordsByModule;
}

export function useDemoRecords(moduleKey: string) {
  const snapshot = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot,
    () => serverState,
  );
  return snapshot[moduleKey] ?? [];
}

export function getDemoRecords(moduleKey: string) {
  loadStoredState();
  return recordsByModule[moduleKey] ?? [];
}

export function closeOverdueProjects(today: string) {
  const overdueProjects = getDemoRecords("projects").filter(
    (project) =>
      !project.archived &&
      project.dueDate &&
      project.dueDate.slice(0, 10) <= today &&
      !["completed", "closed", "cancelled"].includes(project.status.toLowerCase()),
  );
  return overdueProjects.map((project) =>
    saveDemoRecord("projects", { status: "Closed" }, project.id),
  );
}

export function getExchangeRateToUGX(
  currency: string,
  settings: DemoRecord[] = getDemoRecords("settings"),
): number | undefined {
  const setting = settings.find((record) => record.title === `Exchange rate (${currency} to UGX)`);
  if (!setting || setting.status !== "Active") return undefined;
  const rate = Number(setting.description.replace(/[,\s]/g, ""));
  return Number.isFinite(rate) && rate > 0 ? rate : undefined;
}

export function isValidReferenceFormat(template: string) {
  const tokens = template.match(/\{[^}]+\}/g) ?? [];
  return (
    tokens.filter((token) => token === "{PREFIX}").length === 1 &&
    tokens.filter((token) => token === "{YYYY}").length === 1 &&
    tokens.filter((token) => token === "{SEQ}").length === 1 &&
    tokens.every((token) => ["{PREFIX}", "{YYYY}", "{SEQ}"].includes(token))
  );
}

export function generateNextReference(
  module: DemoModule,
  records: DemoRecord[],
  settings: DemoRecord[] = getDemoRecords("settings"),
  year = new Date().getFullYear(),
) {
  const setting = settings.find(
    (item) =>
      item.title === `Reference format · ${module.key}` &&
      item.status === "Active" &&
      !item.archived,
  );
  const template = String(setting?.description || "{PREFIX}-{YYYY}-{SEQ}");
  if (!isValidReferenceFormat(template)) {
    throw new Error(
      `The reference format for ${module.title} must contain {PREFIX}, {YYYY}, and {SEQ} exactly once.`,
    );
  }

  const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = template
    .split(/(\{PREFIX\}|\{YYYY\}|\{SEQ\})/g)
    .map((part) =>
      part === "{PREFIX}"
        ? escapeRegex(module.referencePrefix)
        : part === "{YYYY}"
          ? escapeRegex(String(year))
          : part === "{SEQ}"
            ? "(\\d+)"
            : escapeRegex(part),
    )
    .join("");
  const matcher = new RegExp(`^${pattern}$`);
  const sequence = records.reduce((next, record) => {
    const match = record.reference.match(matcher);
    return match ? Math.max(next, Number(match[1]) + 1) : next;
  }, 1);
  return template
    .replace("{PREFIX}", module.referencePrefix)
    .replace("{YYYY}", String(year))
    .replace("{SEQ}", String(sequence).padStart(3, "0"));
}

export function calculateReceiptOutstandingBalance(
  invoice: Pick<DemoRecord, "amount"> & Partial<Pick<DemoRecord, "outstandingBalance">>,
  receiptTotal: number,
) {
  return Number(invoice.amount || 0) + Number(invoice["outstandingBalance"] || 0) - receiptTotal;
}

export function saveDemoRecord(
  moduleKey: string,
  values: Partial<DemoRecord>,
  id?: string,
  reason?: string,
) {
  loadStoredState();
  const module = DEMO_MODULES.find((item) => item.key === moduleKey);
  if (!module) throw new Error(`Unknown demo module "${moduleKey}".`);
  const now = new Date().toISOString();
  const previous = id ? (recordsByModule[moduleKey] ?? []).find((row) => row.id === id) : undefined;
  const actor = "Miriam Atim";
  const historyEntry = {
    action: previous ? "Updated" : "Created",
    actor,
    at: now,
    ...(reason ? { reason } : {}),
    ...(previous
      ? {
          details: Object.entries(values)
            .filter(([key, value]) => previous[key] !== value)
            .map(
              ([key, value]) =>
                `${key}: ${formatHistoryValue(previous[key])} → ${formatHistoryValue(value)}`,
            )
            .join("; "),
        }
      : {}),
  };
  const next: DemoRecord = {
    ...(previous ?? makeSeedRecord(module, {}, recordsByModule[moduleKey]?.length ?? 0)),
    ...values,
    id: previous?.id ?? createId(moduleKey),
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
    history: [...(previous?.history ?? []), historyEntry],
  };
  const current = recordsByModule[moduleKey] ?? [];
  recordsByModule = {
    ...recordsByModule,
    [moduleKey]: previous ? current.map((row) => (row.id === id ? next : row)) : [next, ...current],
  };
  if (moduleKey !== "audit" && moduleKey !== "notifications") {
    appendAudit({
      action: historyEntry.action,
      reference: next.reference,
      title: next.title,
      description: historyEntry.details || historyEntry.action,
      at: now,
      ...(reason ? { reason } : {}),
    });
  }
  if (moduleKey === "issues" && previous) {
    if (values.owner && values.owner !== previous.owner) {
      appendIssueNotification(
        "Project issue assigned",
        `${next.title} is now assigned to ${String(values.owner)}.`,
        next,
        now,
      );
    }
    if (values.status === "Resolved" && previous.status !== "Resolved") {
      appendIssueNotification("Project issue resolved", `${next.title} was resolved.`, next, now);
    }
  }
  persistAndNotify();
  return next;
}

function formatHistoryValue(value: unknown) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

export function archiveDemoRecord(moduleKey: string, id: string, archived = true, reason?: string) {
  loadStoredState();
  const current = recordsByModule[moduleKey] ?? [];
  recordsByModule = {
    ...recordsByModule,
    [moduleKey]: current.map((row) =>
      row.id === id
        ? {
            ...row,
            archived,
            updatedAt: new Date().toISOString(),
            history: [
              ...row.history,
              {
                action: archived ? "Archived" : "Restored",
                actor: "Miriam Atim",
                at: new Date().toISOString(),
                ...(reason ? { reason } : {}),
              },
            ],
          }
        : row,
    ),
  };
  if (moduleKey !== "audit") {
    const record = current.find((row) => row.id === id);
    if (record) {
      appendAudit({
        action: archived ? "Archived" : "Restored",
        reference: record.reference,
        title: record.title,
        description: record.title,
        at: new Date().toISOString(),
        ...(reason ? { reason } : {}),
      });
    }
  }
  persistAndNotify();
}

export function resetDemoData() {
  recordsByModule = createInitialState();
  loadedFromStorage = true;
  projectCommentsById = {};
  loadedProjectComments = true;
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(PROJECT_COMMENTS_STORAGE_KEY);
  }
  persistAndNotify();
}
