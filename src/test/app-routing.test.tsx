import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { ALL_NAV_ITEMS } from "@/lib/navigation";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("routes every module shown in the sidebar", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    for (const item of ALL_NAV_ITEMS) {
      const matches = router.matchRoutes(item.url);
      expect(matches.at(-1)?.routeId, item.title).not.toBe(rootRouteId);
    }
  });

  it("matches direct project-linked transaction and file detail URLs", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    for (const path of [
      "/quotations?record=quotations-1&fromProject=projects-1",
      "/invoices?record=invoices-1&fromProject=projects-1",
      "/receipts?record=receipts-1&fromProject=projects-1",
      "/lpos?record=lpos-1&fromProject=projects-1",
      "/customer-orders?record=customer-orders-1&fromProject=projects-1",
      "/payment-vouchers?record=payment-vouchers-1&fromProject=projects-1",
      "/deliveries?record=deliveries-1&fromProject=projects-1",
      "/documents?record=documents-1&fromProject=projects-1",
    ]) {
      expect(router.matchRoutes(path).at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("does not show the removed My Projects destination", () => {
    expect(ALL_NAV_ITEMS.some((item) => item.url === "/my-projects")).toBe(false);
  });

  it("keeps dashboard and quotations prominent and exposes notifications, audit history, and settings", () => {
    expect(ALL_NAV_ITEMS[0]).toMatchObject({ title: "Dashboard", url: "/dashboard" });
    expect(ALL_NAV_ITEMS[1]).toMatchObject({ title: "Quotations", url: "/quotations" });
    expect(ALL_NAV_ITEMS.some((item) => item.url === "/notifications")).toBe(true);
    expect(ALL_NAV_ITEMS.some((item) => item.url === "/audit")).toBe(true);
    expect(ALL_NAV_ITEMS.some((item) => item.url === "/approvals")).toBe(false);
    expect(ALL_NAV_ITEMS.some((item) => item.url === "/issues")).toBe(false);
    expect(new Set(ALL_NAV_ITEMS.map((item) => item.url))).toEqual(
      new Set([
        "/dashboard",
        "/quotations",
        "/projects",
        "/notifications",
        "/invoices",
        "/lpos",
        "/payment-vouchers",
        "/deliveries",
        "/audit",
        "/users",
        "/settings",
      ]),
    );
    expect(ALL_NAV_ITEMS.find((item) => item.url === "/users")?.title).toBe("User Management");
  });
});
