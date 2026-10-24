import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { FormField, NativeSelect } from "@/components/common/FormField";
import { PasswordChecklist, PasswordInput } from "@/components/common/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { bootstrapAdmin, getSetupStatus } from "@/lib/setup.functions";
import { passwordIssues } from "@/lib/password";
import { errorMessage } from "@/lib/errors";
import { ROLE_LABELS } from "@/lib/roles";

export const Route = createFileRoute("/setup")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "First-time setup — Pureflex ERP" },
      { name: "description", content: "Create the first administrator account for Pureflex ERP." },
      { property: "og:title", content: "First-time setup — Pureflex ERP" },
      { property: "og:description", content: "Create the first administrator account for Pureflex ERP." },
    ],
  }),
  component: SetupPage,
});

type BusinessRole = "executive_manager" | "finance" | "technical";

function SetupPage() {
  const navigate = useNavigate();
  const check = useServerFn(getSetupStatus);
  const run = useServerFn(bootstrapAdmin);
  const status = useQuery({ queryKey: ["setup-status"], queryFn: () => check() });

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessRole, setBusinessRole] = useState<BusinessRole>("executive_manager");
  const [errors, setErrors] = useState<{ fullName?: string | undefined; email?: string | undefined; password?: string | undefined; form?: string | undefined }>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (fullName.trim().length < 2) next.fullName = "Enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid email address";
    const issues = passwordIssues(password);
    if (issues.length) next.password = issues[0];
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await run({ data: { fullName, email, password, businessRole } });
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) throw error;
      toast.success("Administrator account created.");
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  if (status.isLoading) {
    return (
      <AuthLayout title="First-time setup">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Checking system status…
        </p>
      </AuthLayout>
    );
  }

  if (status.error || !status.data?.needsSetup) {
    return (
      <AuthLayout
        title="Setup is already complete"
        description={status.error ? errorMessage(status.error) : "An administrator already exists. New accounts are created by invitation."}
      >
        <Button asChild className="w-full">
          <Link to="/auth" search={{ redirect: undefined }}>Go to sign in</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="First-time setup"
      description="Create the first System Administrator. Everyone else joins by invitation from this account."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{errors.form}</AlertDescription>
          </Alert>
        )}
        <FormField label="Full name" htmlFor="full-name" required error={errors.fullName}>
          <Input id="full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
        </FormField>
        <FormField label="Work email" htmlFor="setup-email" required error={errors.email}>
          <Input id="setup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </FormField>
        <FormField label="Business role" htmlFor="business-role" hint="Sets your starting dashboard. You can change it later.">
          <NativeSelect id="business-role" value={businessRole} onChange={(e) => setBusinessRole(e.target.value as BusinessRole)}>
            {(["executive_manager", "finance", "technical"] as const).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="Password" htmlFor="setup-password" required error={errors.password}>
          <PasswordInput id="setup-password" value={password} onChange={setPassword} invalid={Boolean(errors.password)} />
        </FormField>
        <PasswordChecklist value={password} />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Create administrator
        </Button>
      </form>
    </AuthLayout>
  );
}
