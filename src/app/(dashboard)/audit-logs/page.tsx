import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FileClock } from "lucide-react";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Audit Logs",
};

export default async function AuditLogsPage() {
  const ctx = await requireOrganizationContext();
  if (
    !hasPermission(ctx.permissions, PERMISSIONS.AUDIT_READ, ctx.isSuperAdmin)
  ) {
    redirect("/dashboard");
  }

  const supabase = await createSupabaseServerClient();
  const { data: logs } = await supabase
    .from("audit_logs")
    .select("*")
    .eq("organization_id", ctx.activeOrganization.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Security & Tenant Audit Logs
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Append-only PostgreSQL audit trail for {ctx.activeOrganization.name}.
        </p>
      </div>

      {(logs?.length ?? 0) === 0 ? (
        <EmptyState
          icon={FileClock}
          title="No audit logs yet"
          description="Organization provisioning, branch changes, role edits, and module toggles are logged here automatically."
        />
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Recent Events ({logs?.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Metadata</TableHead>
                  <TableHead>Timestamp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs?.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>
                      <Badge variant="violet" className="font-mono text-xs">
                        {log.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600 capitalize">
                      {log.entity_type}
                    </TableCell>
                    <TableCell>
                      <code className="block max-w-md truncate font-mono text-xs text-slate-500">
                        {JSON.stringify(log.metadata)}
                      </code>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(
                        log.created_at,
                        ctx.activeOrganization.timezone
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
