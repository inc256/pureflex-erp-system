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
      title="Demo workspace"
      description="This demo ERP is connected to Supabase and has no authentication."
    >
      <div className="space-y-5">
        <Alert>
          <DatabaseZap className="size-4" />
          <AlertDescription>
            Demo records are stored in Supabase. Anyone who can access this application can read or
            change them.
          </AlertDescription>
        </Alert>
        <Button className="w-full" onClick={() => router.history.push("/dashboard")}>
          Open workspace <ArrowRight />
        </Button>
      </div>
    </AuthLayout>
  );
}
