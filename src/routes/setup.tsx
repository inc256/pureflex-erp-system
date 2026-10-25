import { createFileRoute, useRouter } from "@tanstack/react-router";
import { DatabaseZap } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/setup")({
  ssr: false,
  head: () => ({ meta: [{ title: "Setup unavailable in demo — Pureflex ERP" }] }),
  component: SetupPage,
});

function SetupPage() {
  const router = useRouter();
  return (
    <AuthLayout
      title="First-time setup"
      description="Administrator provisioning requires the backend and is disabled in local demo mode."
    >
      <div className="space-y-4">
        <Alert>
          <DatabaseZap className="size-4" />
          <AlertDescription>
            No account or administrator data will be created while Supabase is disconnected.
          </AlertDescription>
        </Alert>
        <Button className="w-full" onClick={() => router.history.push("/dashboard")}>
          Return to demo dashboard
        </Button>
      </div>
    </AuthLayout>
  );
}
