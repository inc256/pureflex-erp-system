import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { ArrowLeft, Eye, EyeOff, Loader2, MailCheck, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { FormField } from "@/components/common/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { safeRedirect } from "@/lib/redirect";
import { getSetupStatus } from "@/lib/setup.functions";
import { errorMessage } from "@/lib/errors";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : undefined,
  }),
  beforeLoad: async ({ search }) => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: safeRedirect(search.redirect), replace: true });
  },
  head: () => ({
    meta: [
      { title: "Sign in — Pureflex ERP" },
      { name: "description", content: "Sign in to the Pureflex ERP system with your work email." },
      { property: "og:title", content: "Sign in — Pureflex ERP" },
      { property: "og:description", content: "Sign in to the Pureflex ERP system with your work email." },
    ],
  }),
  component: AuthPage,
});

const emailSchema = z.string().trim().email("Enter a valid email address");

function AuthPage() {
  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  return mode === "signin" ? <SignInForm onForgot={() => setMode("forgot")} /> : <ForgotForm onBack={() => setMode("signin")} />;
}

function SignInForm({ onForgot }: { onForgot: () => void }) {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const checkSetup = useServerFn(getSetupStatus);
  const setup = useQuery({ queryKey: ["setup-status"], queryFn: () => checkSetup(), staleTime: 60_000 });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string | undefined; password?: string | undefined; form?: string | undefined }>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) next.email = parsed.error.issues[0]?.message;
    if (!password) next.password = "Enter your password";
    setErrors(next);
    if (next.email || next.password) return;

    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: parsed.data!, password });
    setBusy(false);
    if (error) {
      setErrors({
        form: /invalid login credentials/i.test(error.message)
          ? "The email or password is incorrect."
          : /email not confirmed/i.test(error.message)
            ? "This account has not been activated yet. Use the link in your invitation email."
            : /banned|disabled/i.test(error.message)
              ? "This account has been deactivated. Contact your administrator."
              : errorMessage(error),
      });
      return;
    }
    navigate({ to: safeRedirect(search.redirect), replace: true });
  };

  return (
    <AuthLayout
      title="Sign in"
      description="Use the work email your administrator invited."
      footer={
        setup.data?.needsSetup ? (
          <Alert>
            <ShieldCheck className="size-4" />
            <AlertDescription>
              No administrator exists yet.{" "}
              <Link to="/setup" className="font-medium text-primary hover:underline">
                Run first-time setup
              </Link>
            </AlertDescription>
          </Alert>
        ) : (
          <p>No public registration. Ask your system administrator for an invitation.</p>
        )
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{errors.form}</AlertDescription>
          </Alert>
        )}
        <FormField label="Email" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errors.email)}
            autoFocus
          />
        </FormField>
        <FormField label="Password" htmlFor="password" error={errors.password}>
          <div className="relative">
            <Input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(errors.password)}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </FormField>
        <div className="flex justify-end">
          <button type="button" onClick={onForgot} className="text-sm font-medium text-primary hover:underline">
            Forgot password?
          </button>
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}

function ForgotForm({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    setError(undefined);
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (err && !/user not found/i.test(err.message)) {
      setError(/rate limit/i.test(err.message) ? "Too many requests. Please wait a few minutes and try again." : errorMessage(err));
      return;
    }
    // Same message whether or not the account exists, to avoid revealing accounts.
    setSent(true);
  };

  return (
    <AuthLayout title="Reset your password" description="We'll email you a secure link to choose a new password.">
      {sent ? (
        <div className="space-y-4">
          <Alert>
            <MailCheck className="size-4" />
            <AlertDescription>
              If an account exists for <strong>{email}</strong>, a reset link is on its way. The link expires after a short time.
            </AlertDescription>
          </Alert>
          <Button variant="outline" className="w-full" onClick={onBack}>
            <ArrowLeft /> Back to sign in
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <FormField label="Email" htmlFor="reset-email" error={error}>
            <Input
              id="reset-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(error)}
              autoFocus
            />
          </FormField>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} Send reset link
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={onBack}>
            <ArrowLeft /> Back to sign in
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
