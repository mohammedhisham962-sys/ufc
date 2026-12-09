import { Database, ShieldAlert } from "lucide-react";
import { Alert } from "@/components/ui/alert";

export function SupabaseSetupNotice() {
  return (
    <Alert variant="warning" className="flex-col sm:flex-row items-start">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
        <Database className="size-4" />
      </div>
      <div className="space-y-1.5 text-xs sm:text-sm">
        <div className="flex items-center gap-1.5 font-semibold text-amber-950">
          <ShieldAlert className="size-4" />
          <span>Supabase Connection Required</span>
        </div>
        <p className="text-amber-900/90 leading-relaxed">
          Authentication and database actions are disabled until real Supabase
          credentials are configured. Copy <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env.example</code> to{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env.local</code>, apply migrations in{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">supabase/migrations/</code>, and restart the server.
        </p>
      </div>
    </Alert>
  );
}
