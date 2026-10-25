import type { ReactNode } from "react";
import { BrandMark } from "@/components/layout/BrandMark";

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,520px)]">
      <aside className="relative hidden overflow-hidden bg-sidebar text-sidebar-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <BrandMark variant="dark" />
        <div className="max-w-md space-y-4">
          <p className="text-3xl font-semibold leading-tight tracking-tight text-sidebar-accent-foreground">
            Projects, billing, purchasing and payments in one controlled system.
          </p>
          <p className="text-sm text-sidebar-muted">
            Internal access for Pureflex staff. Accounts are created by invitation from your system
            administrator.
          </p>
        </div>
        <div className="brand-stripe h-1 w-24 rounded-full" aria-hidden />
      </aside>
      <main className="flex items-center justify-center bg-background px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <BrandMark />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
