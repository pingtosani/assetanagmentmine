import { useState, type FormEvent } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Check, Circle, KeyRound, Package } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { mustSetPassword } from "@/lib/access.shared";
import { passwordMeetsRules, passwordRuleStatus } from "@/lib/password-rules";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/set-password")({
  ssr: false,
  beforeLoad: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth", search: {} });
    if (!mustSetPassword(user)) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Set your new password — Asset Management System" },
      {
        name: "description",
        content: "Choose a new password to continue to your asset management workspace.",
      },
      { property: "og:title", content: "Set your new password — Asset Management System" },
      {
        property: "og:description",
        content: "Choose a secure password, then sign in again to open your workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SetPasswordPage,
});

function SetPasswordPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rules = passwordRuleStatus(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit = passwordMeetsRules(newPassword) && passwordsMatch && !busy;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!passwordMeetsRules(newPassword)) {
      setError("Meet every password requirement before continuing.");
      return;
    }
    if (!passwordsMatch) {
      setError("Passwords don't match. Re-enter them and try again.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
        data: { must_change_password: false },
      });
      if (updateError) throw updateError;
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      await navigate({ to: "/auth", search: { passwordChanged: true }, replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't update your password.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <KeyRound className="size-6" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Set Your New Password</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your account is using a temporary password. Choose a new one to continue.
          </p>
        </div>
        <section className="rounded-xl border bg-card p-6 shadow-sm">
          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <PasswordInput
                id="new-password"
                value={newPassword}
                onValueChange={setNewPassword}
                autoComplete="new-password"
                minLength={8}
              />
            </div>
            <ul aria-label="Password requirements" className="space-y-1.5 text-xs">
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className={rule.met ? "flex items-center gap-2 text-primary" : "flex items-center gap-2 text-muted-foreground"}
                >
                  {rule.met ? <Check className="size-3.5" /> : <Circle className="size-3" />}
                  {rule.label}
                </li>
              ))}
            </ul>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <PasswordInput
                id="confirm-password"
                value={confirmPassword}
                onValueChange={setConfirmPassword}
                autoComplete="new-password"
                minLength={8}
              />
              {confirmPassword ? (
                <p className={`text-xs ${passwordsMatch ? "text-primary" : "text-destructive"}`}>
                  {passwordsMatch ? "Passwords match." : "Passwords don't match yet."}
                </p>
              ) : null}
            </div>
            {error && (
              <div
                role="alert"
                className="flex gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {error}
              </div>
            )}
            <Button className="w-full" disabled={!canSubmit}>
              {busy ? "Saving…" : "Save New Password"}
            </Button>
          </form>
        </section>
        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Package className="size-3.5" /> Asset Management System
        </p>
      </div>
    </main>
  );
}
