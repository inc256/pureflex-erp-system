import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowRight, DatabaseZap } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({ meta: [{ title: "Local workspace — Pureflex ERP" }] }),
  component: AuthPage,
});

function AuthPage() {
  const router = useRouter();
  return (
    <AuthLayout
      title="Local workspace"
      description="This locally hosted ERP is connected to its SQLite database and has no authentication."
    >
      <div className="space-y-5">
        <Alert>
          <DatabaseZap className="size-4" />
          <AlertDescription>
            Business records are stored in the local SQLite database. Anyone who can reach this
            server can access the records.
          </AlertDescription>
        </Alert>
        <Button className="w-full" onClick={() => router.history.push("/dashboard")}>
          Open workspace <ArrowRight />
        </Button>
      </div>
    </AuthLayout>
  );
}
