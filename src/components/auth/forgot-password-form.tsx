"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import { forgotPasswordAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

export function ForgotPasswordForm({ supabaseReady }: { supabaseReady: boolean }) {
  const [email, setEmail] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [status, setStatus] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setStatus(null);
    try {
      const res = await forgotPasswordAction({ email });
      setStatus({
        type: res.ok ? "success" : "error",
        message: res.message ?? "Request completed.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {status ? <Alert variant={status.type}>{status.message}</Alert> : null}
      <div className="space-y-1.5">
        <Label htmlFor="forgot-email">Work Email</Label>
        <Input
          id="forgot-email"
          type="email"
          required
          disabled={!supabaseReady || pending}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@organization.com"
        />
      </div>
      <Button
        type="submit"
        className="w-full"
        disabled={!supabaseReady || pending}
      >
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Sending reset link...
          </>
        ) : (
          <>
            <Mail className="size-4" />
            Send Reset Link
          </>
        )}
      </Button>
      <p className="text-center text-sm text-slate-600">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-violet-700 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
