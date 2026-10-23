import {
  LayoutDashboard,
  Bell,
  FolderKanban,
  UserRound,
  ListChecks,
  TriangleAlert,
  Building2,
  Truck,
  FileText,
  ClipboardList,
  Receipt,
  Wallet,
  FileMinus,
  FileInput,
  ShoppingCart,
  Banknote,
  Undo2,
  PackageCheck,
  CheckCheck,
  Paperclip,
  BarChart3,
  Users,
  Settings,
  History,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  /** "live" modules are connected; "planned" modules show an explanatory page. */
  status: "live" | "planned";
  access?: "admin" | "manager";
};

export type NavGroup = { label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, status: "live" },
      { title: "Notifications", url: "/notifications", icon: Bell, status: "live" },
    ],
  },
  {
    label: "Projects",
    items: [
      { title: "Projects", url: "/projects", icon: FolderKanban, status: "live" },
      { title: "My Projects", url: "/my-projects", icon: UserRound, status: "live" },
      { title: "Tasks & Milestones", url: "/tasks", icon: ListChecks, status: "planned" },
      { title: "Project Issues", url: "/issues", icon: TriangleAlert, status: "live" },
    ],
  },
  {
    label: "Registers",
    items: [
      { title: "Customers", url: "/customers", icon: Building2, status: "live" },
      { title: "Suppliers", url: "/suppliers", icon: Truck, status: "live" },
    ],
  },
  {
    label: "Sales & Receivables",
    items: [
      { title: "Quotations", url: "/quotations", icon: FileText, status: "planned" },
      { title: "Customer POs", url: "/customer-orders", icon: ClipboardList, status: "planned" },
      { title: "Customer Invoices", url: "/invoices", icon: Receipt, status: "planned" },
      { title: "Customer Receipts", url: "/receipts", icon: Wallet, status: "planned" },
      { title: "Credit Notes", url: "/credit-notes", icon: FileMinus, status: "planned" },
      { title: "Customer Refunds", url: "/refunds", icon: Undo2, status: "planned" },
    ],
  },
  {
    label: "Purchasing & Payables",
    items: [
      { title: "Supplier Invoices", url: "/supplier-invoices", icon: FileInput, status: "planned" },
      { title: "Supplier LPOs", url: "/lpos", icon: ShoppingCart, status: "planned" },
      { title: "Payment Vouchers", url: "/payment-vouchers", icon: Banknote, status: "planned" },
      { title: "Delivery Notes", url: "/deliveries", icon: PackageCheck, status: "planned" },
    ],
  },
  {
    label: "Control",
    items: [
      { title: "Approvals", url: "/approvals", icon: CheckCheck, status: "planned" },
      { title: "Documents", url: "/documents", icon: Paperclip, status: "planned" },
      { title: "Reports & Exports", url: "/reports", icon: BarChart3, status: "planned" },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Users & Access", url: "/admin/users", icon: Users, status: "live", access: "admin" },
      { title: "System Settings", url: "/settings", icon: Settings, status: "live" },
      { title: "Audit History", url: "/audit", icon: History, status: "live", access: "manager" },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function findNavItem(path: string): NavItem | undefined {
  return ALL_NAV_ITEMS.find((i) => path === i.url || path.startsWith(i.url + "/"));
}
