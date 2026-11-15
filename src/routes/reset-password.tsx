import { createFileRoute, useRouter } from "@tanstack/react-router";
import { DatabaseZap } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({ meta: [{ title: "Password recovery unavailable — Pureflex ERP" }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const router = useRouter();
  return (
    <AuthLayout
      title="Password recovery"
      description="Password recovery requires a connected authentication service."
    >
      <div className="space-y-4">
        <Alert>
          <DatabaseZap className="size-4" />
          <AlertDescription>
            This local workspace does not use authentication or password accounts.
          </AlertDescription>
        </Alert>
        <Button className="w-full" onClick={() => router.history.push("/dashboard")}>
          Return to dashboard
        </Button>
      </div>
    </AuthLayout>
  );
}
