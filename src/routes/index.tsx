import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// Internal system: there is no public home page. Send people to the
// dashboard when signed in, otherwise to sign-in.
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
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    throw redirect({ to: data.session ? "/dashboard" : "/auth", replace: true });
  },
  component: () => null,
});
