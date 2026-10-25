import {
  LayoutDashboard,
  Bell,
  FolderKanban,
  ListChecks,
  FileText,
  Receipt,
  Wallet,
  ShoppingCart,
  Banknote,
  PackageCheck,
  ClipboardCheck,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  status: "demo";
  access?: "admin" | "manager";
};

export type NavGroup = { label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, status: "demo" }],
  },
  {
    label: "Quotation",
    items: [{ title: "Quotations", url: "/quotations", icon: FileText, status: "demo" }],
  },
  {
    label: "Approvals",
    items: [{ title: "Approvals", url: "/approvals", icon: ClipboardCheck, status: "demo" }],
  },
  {
    label: "Updates",
    items: [{ title: "Notifications", url: "/notifications", icon: Bell, status: "demo" }],
  },
  {
    label: "Project progress",
    items: [
      { title: "Projects", url: "/projects", icon: FolderKanban, status: "demo" },
      { title: "Tasks & Milestones", url: "/tasks", icon: ListChecks, status: "demo" },
    ],
  },
  {
    label: "Transactions",
    items: [
      { title: "Customer Invoices", url: "/invoices", icon: Receipt, status: "demo" },
      { title: "Customer Receipts", url: "/receipts", icon: Wallet, status: "demo" },
      { title: "Supplier LPOs", url: "/lpos", icon: ShoppingCart, status: "demo" },
      { title: "Payment Vouchers", url: "/payment-vouchers", icon: Banknote, status: "demo" },
      { title: "Delivery Notes", url: "/deliveries", icon: PackageCheck, status: "demo" },
    ],
  },
  {
    label: "Administration",
    items: [{ title: "System Settings", url: "/settings", icon: Settings, status: "demo" }],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function findNavItem(path: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find((i) => path === i.url || path.startsWith(i.url + "/"));
}
