import {
  LayoutDashboard,
  Bell,
  FolderKanban,
  FileText,
  Receipt,
  ShoppingCart,
  Banknote,
  PackageCheck,
  ClipboardList,
  Settings,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  status: "local";
  access?: "admin" | "manager";
};

export type NavGroup = { label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, status: "local" }],
  },
  {
    label: "Quotation",
    items: [{ title: "Quotations", url: "/quotations", icon: FileText, status: "local" }],
  },
  {
    label: "Updates",
    items: [{ title: "Notifications", url: "/notifications", icon: Bell, status: "local" }],
  },
  {
    label: "Project progress",
    items: [{ title: "Projects", url: "/projects", icon: FolderKanban, status: "local" }],
  },
  {
    label: "Transactions",
    items: [
      { title: "Customer Invoices", url: "/invoices", icon: Receipt, status: "local" },
      { title: "LPO & PO", url: "/lpos", icon: ShoppingCart, status: "local" },
      { title: "Payment Vouchers", url: "/payment-vouchers", icon: Banknote, status: "local" },
      { title: "Delivery Notes", url: "/deliveries", icon: PackageCheck, status: "local" },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Audit History", url: "/audit", icon: ClipboardList, status: "local" },
      { title: "User Management", url: "/users", icon: UsersRound, status: "local" },
      { title: "System Settings", url: "/settings", icon: Settings, status: "local" },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function findNavItem(path: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find((i) => path === i.url || path.startsWith(i.url + "/"));
}
