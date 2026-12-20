import { useState, type FormEvent } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Package } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { mustSetPassword } from "@/lib/access.shared";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    ...(search["passwordChanged"] === "1" || search["passwordChanged"] === true
      ? { passwordChanged: true as const }
      : {}),
  }),
  beforeLoad: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) throw redirect({ to: mustSetPassword(user) ? "/set-password" : "/" });
  },
  head: () => ({
    meta: [
      { title: "Sign in — Asset Management System" },
      {
        name: "description",
        content: "Sign in to securely manage assets, tickets, reports and staff.",
      },
      { property: "og:title", content: "Sign in — Asset Management System" },
      { property: "og:description", content: "Secure access to your asset management workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function signInErrorMessage(cause: unknown) {
  const message = cause instanceof Error ? cause.message : "";
  if (/invalid login credentials/i.test(message)) return "Invalid username or password.";
  if (/email not confirmed/i.test(message))
    return "This account is not confirmed. Ask your Super Admin to reset its password.";
  return message || "Couldn't sign in. Check your username and password.";
}

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signInWithGoogle() {
    setGoogleBusy(true);
    setError(null);
    try {
      const { error: googleError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
      if (googleError) throw googleError;
    } catch {
      setError(
        "Couldn't start Google sign-in. Check that Google is enabled in Supabase, then try again.",
      );
      setGoogleBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const email = `${username.trim().toLowerCase()}@app.local`;
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Your session couldn't be started. Please try again.");
      await navigate({ to: mustSetPassword(user) ? "/set-password" : "/", replace: true });
    } catch (cause) {
      setError(signInErrorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Package className="size-6" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">Asset Management System</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Secure access to your branches, assets and service workflows.
          </p>
        </div>
        <section className="rounded-xl border bg-card p-6 shadow-sm">
          {search.passwordChanged ? (
            <div
              role="status"
              className="mb-4 flex gap-2 rounded-md bg-primary/10 p-3 text-sm font-medium text-primary"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              Password changed successfully. Please sign in with your new password.
            </div>
          ) : null}
          <form className="space-y-4" onSubmit={submit}>
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                autoComplete="username"
                autoCapitalize="none"
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <PasswordInput
                id="password"
                value={password}
                onValueChange={setPassword}
                autoComplete="current-password"
              />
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
            <Button className="w-full" disabled={busy || googleBusy}>
              {busy ? "Signing in…" : "Sign In"}
            </Button>
          </form>
          <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            <span>or</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full gap-[10px] border-[#747775] bg-white px-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
            disabled={busy || googleBusy}
            onClick={signInWithGoogle}
            aria-busy={googleBusy}
          >
            <svg
              aria-hidden="true"
              className="size-[18px] shrink-0"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
            >
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Continue with Google
          </Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Google accounts need authorization from a Super Admin before accessing the app.
          </p>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Forgot password? Contact your Super Admin for a temporary password.
          </p>
        </section>
      </div>
    </main>
  );
}
