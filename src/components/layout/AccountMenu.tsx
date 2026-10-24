import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { KeyRound, LogOut } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { FormField } from "@/components/common/FormField";
import { PasswordChecklist, PasswordInput } from "@/components/common/PasswordField";
import { initials } from "@/lib/format";
import { passwordIssues } from "@/lib/password";
import { ROLE_LABELS } from "@/lib/roles";
import { errorMessage } from "@/lib/errors";
import type { CurrentUser } from "@/lib/session";

export function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { redirect: undefined }, replace: true });
  };
}

export function AccountMenu({ me }: { me: CurrentUser }) {
  const signOut = useSignOut();
  const [pwOpen, setPwOpen] = useState(false);
  const name = me.profile?.full_name || me.email;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-9 gap-2 px-1.5 sm:px-2" aria-label="Account menu">
            <Avatar className="size-7">
              <AvatarFallback className="bg-primary text-[11px] font-semibold text-primary-foreground">{initials(name)}</AvatarFallback>
            </Avatar>
            <span className="hidden max-w-36 truncate text-sm font-medium md:inline">{name}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="font-normal">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-xs text-muted-foreground">{me.email}</p>
            <p className="mt-1 text-xs text-muted-foreground">{me.roles.map((r) => ROLE_LABELS[r]).join(" · ") || "No role assigned"}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setPwOpen(true)}>
            <KeyRound /> Change password
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={signOut}>
            <LogOut /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ChangePasswordDialog open={pwOpen} onOpenChange={setPwOpen} />
    </>
  );
}

function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ current?: string | undefined; next?: string | undefined; confirm?: string | undefined; form?: string | undefined }>({});
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setCurrent("");
    setNext("");
    setConfirm("");
    setErrors({});
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!current) errs.current = "Enter your current password";
    const issues = passwordIssues(next);
    if (issues.length) errs.next = issues[0];
    if (confirm !== next) errs.confirm = "The passwords do not match";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
    setBusy(false);
    if (error) {
      setErrors({
        form: /current password|invalid/i.test(error.message)
          ? "Your current password is incorrect."
          : /pwned|leaked|compromised/i.test(error.message)
            ? "This password has appeared in a data breach. Choose a different one."
            : errorMessage(error),
      });
      return;
    }
    toast.success("Your password has been changed.");
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>Enter your current password, then choose a new one.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {errors.form && <p className="text-sm font-medium text-primary">{errors.form}</p>}
          <FormField label="Current password" htmlFor="cur-pw" error={errors.current}>
            <PasswordInput id="cur-pw" value={current} onChange={setCurrent} autoComplete="current-password" />
          </FormField>
          <FormField label="New password" htmlFor="new-pw" error={errors.next}>
            <PasswordInput id="new-pw" value={next} onChange={setNext} />
          </FormField>
          <PasswordChecklist value={next} />
          <FormField label="Confirm new password" htmlFor="confirm-pw" error={errors.confirm}>
            <PasswordInput id="confirm-pw" value={confirm} onChange={setConfirm} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Change password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
