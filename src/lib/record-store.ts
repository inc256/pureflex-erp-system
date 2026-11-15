import { useSyncExternalStore } from "react";
import { saveSqliteSnapshot } from "@/lib/sqlite.functions";
import type { SqliteSnapshot } from "@/lib/sqlite-store.server";

export type ErpField = {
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

export type RecordHistoryEntry = {
  action: string;
  actor: string;
  at: string;
  reason?: string;
  details?: string;
};

export type ErpRecord = {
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
  history: RecordHistoryEntry[];
  [key: string]: string | number | boolean | RecordHistoryEntry[];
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

export type ErpModule = {
  key: string;
  title: string;
  description: string;
  referencePrefix: string;
  columns: { key: keyof ErpRecord; label: string }[];
  fields: ErpField[];
  statuses: string[];
  action?: "notification" | "document" | "settings" | "report" | "audit";
};

const defaultColumns: ErpModule["columns"] = [
  { key: "reference", label: "Reference" },
  { key: "title", label: "Name / description" },
  { key: "counterparty", label: "Customer / supplier" },
  { key: "date", label: "Date" },
  { key: "amount", label: "Amount" },
  { key: "status", label: "Status" },
];

const coreFields: ErpField[] = [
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

const transactionLineItemsField: ErpField = {
  key: "lineItems",
  label: "Line items (description, quantity and unit price)",
  type: "textarea",
  required: true,
};

const documentTaxRateField: ErpField = {
  key: "taxRate",
  label: "Document tax rate (%)",
  type: "number",
};

const customerRecipientFields: ErpField[] = [
  { key: "recipientLocation", label: "Customer location", required: true },
  { key: "recipientContact", label: "Customer contact", required: true },
  { key: "recipientEmail", label: "Customer email", type: "email", required: true },
];

const quotationAttentionFields: ErpField[] = [
  { key: "attentionName", label: "Attention name", required: true },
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

function moduleConfig(
  key: string,
  title: string,
  description: string,
  referencePrefix: string,
  options: Partial<Pick<ErpModule, "columns" | "fields" | "statuses" | "action">> = {},
): ErpModule {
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
    ...(options.action ? { action: options.action } : {}),
  };
}

export const ERP_MODULES: ErpModule[] = [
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
        { key: "bankDetails", label: "Banking details" },
        { key: "description", label: "Address and notes", type: "textarea" },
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
        { key: "bankDetails", label: "Banking details" },
        { key: "description", label: "Address, tax and payment notes", type: "textarea" },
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
                  type: "select" as const,
                  label: "Related project (optional)",
                }
              : field.key === "owner"
                ? { ...field, type: "select" as const }
                : field,
          ),
        ...quotationAttentionFields,
        { key: "procurementReference", label: "Proc. Ref. No." },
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
        { key: "phone", label: "Contact number", required: true },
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
    },
  ),
  moduleConfig(
    "settings",
    "System Settings",
    "Manage company details, localization, finance and workflow settings.",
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
    },
  ),
];

const LEGACY_DEMO_STORAGE_KEYS = ["pureflex-erp-demo:v1", "pureflex-erp-project-comments:v1"];

type DefaultSetting = {
  category: string;
  title: string;
  description: string;
  owner?: string;
};

const DEFAULT_SETTINGS: DefaultSetting[] = [
  {
    category: "Company profile",
    title: "Company name",
    description: "Pureflex Systems Integration Ltd",
    owner: "Printed on company documents.",
  },
  { category: "Company profile", title: "TIN", description: "", owner: "Company tax ID." },
  { category: "Company profile", title: "Location", description: "" },
  { category: "Company profile", title: "Address", description: "" },
  { category: "Company profile", title: "Phone numbers", description: "" },
  { category: "Company profile", title: "Email", description: "" },
  { category: "Company profile", title: "Website", description: "" },
  { category: "Company profile", title: "Bank account name", description: "" },
  { category: "Company profile", title: "A/C", description: "" },
  { category: "Company profile", title: "Branch", description: "" },
  { category: "Company profile", title: "SWIFT", description: "" },
  { category: "Localization", title: "Default currency", description: "UGX" },
  { category: "Localization", title: "Time zone", description: "Africa/Kampala" },
  { category: "Finance", title: "Default quotation VAT rate (%)", description: "18" },
  ...["USD", "EUR", "KES"].map((currency) => ({
    category: "Finance",
    title: `Exchange rate (${currency} to UGX)`,
    description: "",
    owner: `Set the current ${currency} exchange rate before using this currency.`,
  })),
  ...ERP_MODULES.map((module) => ({
    category: "Numbering",
    title: `Reference format · ${module.key}`,
    description: "{PREFIX}-{YYYY}-{SEQ}",
    owner: `Default reference format for ${module.title}.`,
  })),
];

function currentIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function makeRecord(module: ErpModule, seed: Partial<ErpRecord>, index: number): ErpRecord {
  const now = new Date().toISOString();
  return {
    reference:
      seed.reference ?? `${module.referencePrefix}-2026-${String(index + 1).padStart(3, "0")}`,
    title: seed.title ?? `${module.title} record`,
    counterparty: seed.counterparty ?? "",
    project: seed.project ?? "",
    date: seed.date ?? currentIsoDate(),
    dueDate: seed.dueDate ?? "",
    amount: seed.amount ?? 0,
    currency: seed.currency ?? "UGX",
    exchangeRate:
      seed["exchangeRate"] ?? (seed.currency === undefined || seed.currency === "UGX" ? 1 : 0),
    status: module.key === "receipts" ? "" : (seed.status ?? module.statuses[0] ?? "Draft"),
    owner: seed.owner ?? "",
    description: seed.description ?? "",
    category: seed.category ?? "",
    isRead: seed.isRead ?? true,
    archived: false,
    createdAt: now,
    updatedAt: now,
    history: [{ action: "Created", actor: "Local user", at: now }],
    ...seed,
    id: seed.id ?? createId(module.key),
  } as ErpRecord;
}

function createInitialState(): Record<string, ErpRecord[]> {
  return Object.fromEntries(ERP_MODULES.map((module) => [module.key, []]));
}

function createMissingDefaultSettings(existing: ErpRecord[]) {
  const module = ERP_MODULES.find((item) => item.key === "settings");
  if (!module) throw new Error("The system settings module is unavailable.");

  const existingKeys = new Set(
    existing.map((record) => `${record.category.toLowerCase()}\u0000${record.title.toLowerCase()}`),
  );
  return DEFAULT_SETTINGS.flatMap((setting, index) => {
    const key = `${setting.category.toLowerCase()}\u0000${setting.title.toLowerCase()}`;
    if (existingKeys.has(key)) return [];

    const slug = `${setting.category}-${setting.title}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return [
      makeRecord(
        module,
        {
          id: `default-setting-${slug}`,
          reference: `SET-DEFAULT-${slug.toUpperCase()}`,
          title: setting.title,
          category: setting.category,
          description: setting.description,
          owner: setting.owner ?? "",
          status: "Active",
        },
        existing.length + index,
      ),
    ];
  });
}

const serverState = createInitialState();
let recordsByModule = serverState;
let projectCommentsById: Record<string, ProjectComment[]> = {};
let sqliteLoaded = false;
let persistenceQueue = Promise.resolve();
let persistenceError: unknown = null;
let hasPersistenceError = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function clearLegacyBrowserRecords() {
  if (typeof window === "undefined") return;
  try {
    for (const key of LEGACY_DEMO_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
    window.localStorage.removeItem("pureflex-theme");
    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith("pureflex-preference:")) window.localStorage.removeItem(key);
    }
  } catch (error) {
    console.error("Unable to clear old browser-stored ERP records.", error);
  }
}

function persistAndNotify() {
  notify();
  if (!sqliteLoaded || typeof window === "undefined") return;

  const snapshot: SqliteSnapshot = JSON.parse(
    JSON.stringify({ recordsByModule, projectCommentsById }),
  ) as SqliteSnapshot;
  persistenceQueue = persistenceQueue.then(async () => {
    await saveSqliteSnapshot({ data: snapshot });
    persistenceError = null;
    hasPersistenceError = false;
  });
  persistenceQueue = persistenceQueue.catch((error: unknown) => {
    persistenceError = error;
    hasPersistenceError = true;
    console.error("Unable to persist ERP records to SQLite.", error);
    const message = error instanceof Error ? error.message : "The SQLite save failed.";
    window.dispatchEvent(new CustomEvent("sqlite-persistence-error", { detail: message }));
  });
}

export async function flushSqliteWrites() {
  await persistenceQueue;
  if (hasPersistenceError) throw persistenceError;
}

export async function retrySqlitePersistence() {
  persistAndNotify();
  await flushSqliteWrites();
}

export function hydrateSqliteStore(snapshot: SqliteSnapshot) {
  const emptyState = createInitialState();
  for (const [moduleKey, records] of Object.entries(snapshot.recordsByModule)) {
    if (moduleKey in emptyState) emptyState[moduleKey] = records;
  }
  const missingSettings = createMissingDefaultSettings(emptyState["settings"] ?? []);
  emptyState["settings"] = [...(emptyState["settings"] ?? []), ...missingSettings];
  recordsByModule = emptyState;
  projectCommentsById = snapshot.projectCommentsById;
  sqliteLoaded = true;
  clearLegacyBrowserRecords();
  if (missingSettings.length) {
    persistAndNotify();
  } else {
    notify();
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
  return projectCommentsById[projectId] ?? EMPTY_PROJECT_COMMENTS;
}

export function addProjectComment(
  projectId: string,
  body: string,
  taggedUser?: string,
  recordLinks: ProjectCommentRecordLink[] = [],
) {
  const project = (recordsByModule["projects"] ?? []).find((record) => record.id === projectId);
  if (!project || project.archived) {
    throw new Error("Comments can only be added to an active project.");
  }
  const tagged = taggedUser?.trim();
  if (
    tagged &&
    !(recordsByModule["users"] ?? []).some(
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
    actor: "Local user",
    createdAt: new Date().toISOString(),
    ...(tagged ? { taggedUser: tagged } : {}),
    ...(linkedRecords.length ? { linkedRecords } : {}),
  };
  projectCommentsById = {
    ...projectCommentsById,
    [projectId]: [...(projectCommentsById[projectId] ?? []), comment],
  };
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
  const module = ERP_MODULES.find((item) => item.key === "audit");
  if (!module) return;
  const record = makeRecord(
    module,
    {
      reference: createId("AUD"),
      title: event.title,
      category: event.action,
      counterparty: event.reference,
      description: event.reason
        ? `${event.description} Reason: ${event.reason}`
        : event.description,
      owner: "Local user",
      date: event.at,
      status: "Recorded",
    },
    0,
  );
  recordsByModule = {
    ...recordsByModule,
    audit: [record, ...(recordsByModule["audit"] ?? [])],
  };
}

function appendIssueNotification(title: string, description: string, issue: ErpRecord, at: string) {
  const module = ERP_MODULES.find((item) => item.key === "notifications");
  if (!module) return;
  const record = makeRecord(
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
    notifications: [record, ...(recordsByModule["notifications"] ?? [])],
  };
}

function getSnapshot() {
  return recordsByModule;
}

export function useRecords(moduleKey: string) {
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

export function getRecords(moduleKey: string) {
  return recordsByModule[moduleKey] ?? [];
}

export function closeOverdueProjects(today: string) {
  const overdueProjects = getRecords("projects").filter(
    (project) =>
      !project.archived &&
      project.dueDate &&
      project.dueDate.slice(0, 10) <= today &&
      !["completed", "closed", "cancelled"].includes(project.status.toLowerCase()),
  );
  return overdueProjects.map((project) => saveRecord("projects", { status: "Closed" }, project.id));
}

export function getExchangeRateToUGX(
  currency: string,
  settings: ErpRecord[] = getRecords("settings"),
): number | undefined {
  if (currency === "UGX") return 1;
  const setting = settings.find((record) => record.title === `Exchange rate (${currency} to UGX)`);
  if (!setting || setting.status !== "Active") return undefined;
  const rate = Number(setting.description.replace(/[,\s]/g, ""));
  return Number.isFinite(rate) && rate > 0 ? rate : undefined;
}

export function getDefaultCurrency(settings: ErpRecord[] = getRecords("settings")) {
  const value = settings.find(
    (record) => record.title === "Default currency" && record.status === "Active",
  )?.description;
  return value && ["UGX", "USD", "EUR", "KES"].includes(value) ? value : "UGX";
}

export function getDefaultQuotationVatRate(settings: ErpRecord[] = getRecords("settings")) {
  const value = Number(
    settings.find(
      (record) => record.title === "Default quotation VAT rate (%)" && record.status === "Active",
    )?.description ?? 18,
  );
  return Number.isFinite(value) && value >= 0 ? value : 18;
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
  module: ErpModule,
  records: ErpRecord[],
  settings: ErpRecord[] = getRecords("settings"),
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
  invoice: Pick<ErpRecord, "amount"> & Partial<Pick<ErpRecord, "outstandingBalance">>,
  receiptTotal: number,
) {
  return Number(invoice.amount || 0) + Number(invoice["outstandingBalance"] || 0) - receiptTotal;
}

export function saveRecord(
  moduleKey: string,
  values: Partial<ErpRecord>,
  id?: string,
  reason?: string,
) {
  const module = ERP_MODULES.find((item) => item.key === moduleKey);
  if (!module) throw new Error(`Unknown ERP module "${moduleKey}".`);
  const now = new Date().toISOString();
  const previous = id ? (recordsByModule[moduleKey] ?? []).find((row) => row.id === id) : undefined;
  const actor = "Local user";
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
  const next: ErpRecord = {
    ...(previous ?? makeRecord(module, {}, recordsByModule[moduleKey]?.length ?? 0)),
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

export function archiveRecord(moduleKey: string, id: string, archived = true, reason?: string) {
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
                actor: "Local user",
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

export function deleteRecord(moduleKey: string, id: string) {
  const module = ERP_MODULES.find((item) => item.key === moduleKey);
  if (!module) throw new Error(`Unknown ERP module "${moduleKey}".`);
  const current = recordsByModule[moduleKey] ?? [];
  const record = current.find((row) => row.id === id);
  if (!record) return false;

  recordsByModule = {
    ...recordsByModule,
    [moduleKey]: current.filter((row) => row.id !== id),
  };
  if (moduleKey !== "audit" && moduleKey !== "notifications") {
    appendAudit({
      action: "Deleted",
      reference: record.reference,
      title: record.title,
      description: "Permanently deleted from the local register.",
      at: new Date().toISOString(),
    });
  }
  persistAndNotify();
  return true;
}

export function resetRecordStore() {
  recordsByModule = createInitialState();
  projectCommentsById = {};
  sqliteLoaded = false;
  persistenceError = null;
  hasPersistenceError = false;
  clearLegacyBrowserRecords();
  persistAndNotify();
}
