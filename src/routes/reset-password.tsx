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
            Password reset emails are disabled while the app is running as a local UI demo.
          </AlertDescription>
        </Alert>
        <Button className="w-full" onClick={() => router.history.push("/dashboard")}>
          Return to demo dashboard
        </Button>
      </div>
    </AuthLayout>
  );
}
