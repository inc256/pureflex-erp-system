import { createFileRoute, useRouter } from "@tanstack/react-router";
import { DatabaseZap } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/setup")({
  ssr: false,
  head: () => ({ meta: [{ title: "Setup — Pureflex ERP" }] }),
  component: SetupPage,
});

function SetupPage() {
  const router = useRouter();
  return (
    <AuthLayout
      title="First-time setup"
      description="Authentication is not enabled for this Supabase demo workspace."
    >
      <div className="space-y-4">
        <Alert>
          <DatabaseZap className="size-4" />
          <AlertDescription>
            No account setup is required. Do not store sensitive or production data in this demo.
          </AlertDescription>
        </Alert>
        <Button className="w-full" onClick={() => router.history.push("/dashboard")}>
          Return to dashboard
        </Button>
      </div>
    </AuthLayout>
  );
}
