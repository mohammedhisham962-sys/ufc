"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { loginAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

interface LoginFormProps {
  supabaseReady: boolean;
  notice?: string;
}

export function LoginForm({ supabaseReady, notice }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setPending(true);

    try {
      const result = await loginAction({ email, password });
      if (!result.ok) {
        setError(result.message ?? "Sign in failed.");
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }
      router.push(result.data?.redirectTo ?? "/dashboard");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {notice ? <Alert variant="info">{notice}</Alert> : null}
      {error ? <Alert variant="error">{error}</Alert> : null}

      <div className="space-y-1.5">
        <Label htmlFor="login-email">Work Email</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          required
          disabled={!supabaseReady || pending}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="alex@company.com"
          aria-invalid={Boolean(fieldErrors.email)}
        />
        {fieldErrors.email?.[0] ? (
          <p className="text-xs text-red-600">{fieldErrors.email[0]}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="login-password">Password</Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-violet-700 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          required
          disabled={!supabaseReady || pending}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          aria-invalid={Boolean(fieldErrors.password)}
        />
        {fieldErrors.password?.[0] ? (
          <p className="text-xs text-red-600">{fieldErrors.password[0]}</p>
        ) : null}
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={!supabaseReady || pending}
      >
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Signing in...
          </>
        ) : (
          <>
            <LogIn className="size-4" />
            Sign In to Workspace
          </>
        )}
      </Button>

      <p className="text-center text-sm text-slate-600 pt-2">
        New organization?{" "}
        <Link
          href="/register"
          className="font-semibold text-violet-700 hover:underline"
        >
          Register a tenant
        </Link>
      </p>
    </form>
  );
}
