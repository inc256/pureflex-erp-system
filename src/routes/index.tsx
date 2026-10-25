import { createFileRoute, redirect } from "@tanstack/react-router";

// The UI-only workspace opens directly into its local demo dashboard.
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Pureflex ERP" },
      { name: "description", content: "Sign in to the Pureflex ERP system." },
      { property: "og:title", content: "Pureflex ERP" },
      { property: "og:description", content: "Sign in to the Pureflex ERP system." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard", replace: true });
  },
  component: () => null,
});
