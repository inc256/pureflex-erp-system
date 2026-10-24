import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { FormField } from "@/components/common/FormField";
import { PasswordChecklist, PasswordInput } from "@/components/common/PasswordField";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { passwordIssues } from "@/lib/password";
import { errorMessage } from "@/lib/errors";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Set a new password — Pureflex ERP" },
      { name: "description", content: "Choose a new password for your Pureflex ERP account." },
      { property: "og:title", content: "Set a new password — Pureflex ERP" },
      { property: "og:description", content: "Choose a new password for your Pureflex ERP account." },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "ok" | "invalid">("checking");
  const [isInvite, setIsInvite] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string | undefined; confirm?: string | undefined; form?: string | undefined }>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    if (/type=invite/.test(hash)) setIsInvite(true);
    const hashError = new URLSearchParams(hash.replace(/^#/, "")).get("error_description");

    let settled = false;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        settled = true;
        setReady("ok");
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        settled = true;
        setReady("ok");
      }
    });
    const timer = window.setTimeout(() => {
      if (!settled) {
        setReady("invalid");
        if (hashError) setErrors({ form: hashError });
      }
    }, 2500);
    return () => {
      sub.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const issues = passwordIssues(password);
    const next: typeof errors = {};
    if (issues.length) next.password = issues[0];
    if (confirm !== password) next.confirm = "The passwords do not match";
    setErrors(next);
    if (next.password || next.confirm) return;

    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setErrors({
        form: /pwned|leaked|compromised/i.test(error.message)
          ? "This password has appeared in a data breach. Choose a different one."
          : /same/i.test(error.message)
            ? "Choose a password different from your current one."
            : errorMessage(error),
      });
      return;
    }
    toast.success(isInvite ? "Your password is set. Welcome to Pureflex ERP." : "Your password has been updated.");
    navigate({ to: "/dashboard", replace: true });
  };

  if (ready === "checking") {
    return (
      <AuthLayout title="Checking your link…">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Verifying the secure link.
        </p>
      </AuthLayout>
    );
  }

  if (ready === "invalid") {
    return (
      <AuthLayout title="This link is invalid or has expired" description="Password links can be used once and expire after a short time.">
        {errors.form && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{errors.form}</AlertDescription>
          </Alert>
        )}
        <Button asChild className="w-full">
          <Link to="/auth" search={{ redirect: undefined }}>Back to sign in and request a new link</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={isInvite ? "Set your password" : "Choose a new password"}
      description={isInvite ? "Finish activating your Pureflex ERP account." : "Your new password replaces the old one immediately."}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{errors.form}</AlertDescription>
          </Alert>
        )}
        <FormField label="New password" htmlFor="new-password" error={errors.password}>
          <PasswordInput id="new-password" value={password} onChange={setPassword} invalid={Boolean(errors.password)} />
        </FormField>
        <PasswordChecklist value={password} />
        <FormField label="Confirm new password" htmlFor="confirm-password" error={errors.confirm}>
          <PasswordInput id="confirm-password" value={confirm} onChange={setConfirm} invalid={Boolean(errors.confirm)} />
        </FormField>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} {isInvite ? "Set password and continue" : "Update password"}
        </Button>
      </form>
    </AuthLayout>
  );
}
