import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowRight, DatabaseZap } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({ meta: [{ title: "Demo workspace — Pureflex ERP" }] }),
  component: AuthPage,
});

function AuthPage() {
  const router = useRouter();
  return (
    <AuthLayout
      title="UI demo workspace"
      description="Supabase connectivity is temporarily disabled while the Pureflex ERP interface is being built."
    >
      <div className="space-y-5">
        <Alert>
          <DatabaseZap className="size-4" />
          <AlertDescription>
            This workspace uses sample data saved in your browser. Authentication, email, and live
            business records are not available in demo mode.
          </AlertDescription>
        </Alert>
        <Button className="w-full" onClick={() => router.history.push("/dashboard")}>
          Enter demo workspace <ArrowRight />
        </Button>
      </div>
    </AuthLayout>
  );
}
