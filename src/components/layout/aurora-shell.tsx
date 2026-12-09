"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  CalendarClock,
  CalendarDays,
  Clock,
  Dumbbell,
  FileClock,
  GitBranch,
  IdCard,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Users,
  X,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import {
  switchBranchAction,
  switchOrganizationAction,
} from "@/app/actions/tenants";
import { getIndustryDefinition } from "@/lib/rbac/modules";
import { formatRoleBadgeTone, hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { cn, formatInitials } from "@/lib/utils";
import type { IndustryType } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface ShellSummaryProps {
  user: {
    fullName: string;
    email: string;
    isSuperAdmin: boolean;
  };
  activeOrganization: {
    id: string;
    name: string;
    slug: string;
    industry: IndustryType;
  };
  memberships: {
    organizationId: string;
    organizationName: string;
    roleName: string;
    roleSlug: string;
  }[];
  activeRole: {
    name: string;
    slug: string;
  } | null;
  branches: {
    id: string;
    name: string;
    code: string;
    isHeadquarters: boolean;
  }[];
  activeBranchId: string | "all" | null;
  canViewAllBranches: boolean;
  enabledModules: string[];
  permissions: string[];
}

export function AuroraShell({
  shell,
  children,
}: {
  shell: ShellSummaryProps;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [switching, setSwitching] = React.useState(false);

  const industry = getIndustryDefinition(shell.activeOrganization.industry);
  const hasGymEnabled = shell.enabledModules.some((m) => m.startsWith("gym_"));

  const navItems = [
    {
      label: "Overview",
      href: "/dashboard",
      icon: LayoutDashboard,
      visible: true,
    },
    {
      label: "Branches",
      href: "/branches",
      icon: GitBranch,
      visible: hasPermission(
        shell.permissions,
        PERMISSIONS.BRANCHES_READ,
        shell.user.isSuperAdmin
      ),
    },
    {
      label: "Team & Access",
      href: "/team",
      icon: Users,
      visible: hasPermission(
        shell.permissions,
        PERMISSIONS.TEAM_READ,
        shell.user.isSuperAdmin
      ),
    },
    {
      label: "Roles & RBAC",
      href: "/roles",
      icon: Shield,
      visible: hasPermission(
        shell.permissions,
        PERMISSIONS.ROLES_READ,
        shell.user.isSuperAdmin
      ),
    },
    {
      label: "Modules",
      href: "/settings/modules",
      icon: Layers,
      visible: hasPermission(
        shell.permissions,
        [PERMISSIONS.ORG_READ, PERMISSIONS.MODULES_MANAGE],
        shell.user.isSuperAdmin
      ),
    },
    {
      label: "Organization",
      href: "/settings/organization",
      icon: Settings,
      visible: hasPermission(
        shell.permissions,
        PERMISSIONS.ORG_READ,
        shell.user.isSuperAdmin
      ),
    },
    {
      label: "Audit Logs",
      href: "/audit-logs",
      icon: FileClock,
      visible: hasPermission(
        shell.permissions,
        PERMISSIONS.AUDIT_READ,
        shell.user.isSuperAdmin
      ),
    },
  ].filter((item) => item.visible);

  const hrNavItems = [
    {
      label: "Employees",
      href: "/employees",
      icon: IdCard,
      visible:
        shell.enabledModules.includes("core_hr") &&
        hasPermission(
          shell.permissions,
          [PERMISSIONS.EMPLOYEES_READ, PERMISSIONS.EMPLOYEES_MANAGE],
          shell.user.isSuperAdmin
        ),
    },
    {
      label: "Shifts",
      href: "/shifts",
      icon: CalendarClock,
      visible: shell.enabledModules.includes("shifts"),
    },
    {
      label: "Attendance",
      href: "/attendance",
      icon: Clock,
      visible: shell.enabledModules.includes("attendance"),
    },
    {
      label: "Leave",
      href: "/leave",
      icon: CalendarDays,
      visible: shell.enabledModules.includes("leave"),
    },
  ].filter((item) => item.visible);

  async function handleOrgChange(orgId: string) {
    setSwitching(true);
    try {
      await switchOrganizationAction(orgId);
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  async function handleBranchChange(branchId: string) {
    setSwitching(true);
    try {
      await switchBranchAction(branchId);
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl aurora-button-gradient text-white font-bold shadow-sm shadow-violet-500/20">
              G
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold text-slate-900">Gym HRMS</div>
              <div className="text-[11px] font-medium text-violet-700">
                {industry.accentLabel}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/70 via-white to-sky-50/70 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Tenant Scope
            </span>
            {shell.user.isSuperAdmin ? (
              <Badge variant="violet">Super Admin</Badge>
            ) : shell.activeRole ? (
              <Badge variant={formatRoleBadgeTone(shell.activeRole.slug)}>
                {shell.activeRole.name}
              </Badge>
            ) : null}
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 truncate">
            <Building2 className="size-4 text-violet-600 shrink-0" />
            <span className="truncate">{shell.activeOrganization.name}</span>
          </div>
          <p className="text-[11px] text-slate-500 truncate">
            {industry.label} · /{shell.activeOrganization.slug}
          </p>
        </div>

        <nav aria-label="Workspace navigation" className="space-y-4">
          <div className="space-y-1">
            <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Platform & Access
            </div>
            {navItems.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                    active
                      ? "bg-violet-50 text-violet-900 border border-violet-200/80 shadow-xs"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                  )}
                >
                  <item.icon
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-violet-700" : "text-slate-400"
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>

          {hrNavItems.length > 0 ? (
            <div className="space-y-1">
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Core HR Operations
              </div>
              {hrNavItems.map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                      active
                        ? "bg-violet-50 text-violet-900 border border-violet-200/80 shadow-xs"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                    )}
                  >
                    <item.icon
                      className={cn(
                        "size-4 shrink-0",
                        active ? "text-violet-700" : "text-slate-400"
                      )}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </nav>

        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Configured Modules
            </span>
            <Badge variant="neutral">{shell.enabledModules.length}</Badge>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            {hasGymEnabled ? (
              <span className="inline-flex items-center gap-1 text-violet-800 font-medium">
                <Dumbbell className="size-3.5" />
                Gym & Fitness suite enabled
              </span>
            ) : (
              "Universal HRMS modules active (Gym features hidden)."
            )}
          </p>
          <Link
            href="/settings/modules"
            className="inline-block text-xs font-semibold text-violet-700 hover:underline"
          >
            Manage module toggles →
          </Link>
        </div>
      </div>

      <div className="border-t border-slate-200/80 pt-4 space-y-3">
        <div className="flex items-center gap-3 px-1">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">
            {formatInitials(shell.user.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {shell.user.fullName}
            </p>
            <p className="truncate text-xs text-slate-500">{shell.user.email}</p>
          </div>
        </div>
        <form action={signOutAction}>
          <Button variant="outline" size="sm" className="w-full" type="submit">
            <LogOut className="size-3.5" />
            Sign Out
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-transparent">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 border-r border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full overflow-y-auto shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex flex-1 flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/75 bg-white/85 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="size-5" />
              </button>

              {shell.memberships.length > 1 ? (
                <div className="w-44 sm:w-52">
                  <Select
                    value={shell.activeOrganization.id}
                    onValueChange={handleOrgChange}
                    disabled={switching}
                  >
                    <SelectTrigger aria-label="Switch organization" className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {shell.memberships.map((m) => (
                        <SelectItem
                          key={m.organizationId}
                          value={m.organizationId}
                        >
                          {m.organizationName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-700">
                  <Building2 className="size-3.5 text-violet-600" />
                  <span>{shell.activeOrganization.name}</span>
                </div>
              )}

              <div className="w-44 sm:w-56">
                <Select
                  value={shell.activeBranchId ?? undefined}
                  onValueChange={handleBranchChange}
                  disabled={switching || shell.branches.length === 0}
                >
                  <SelectTrigger aria-label="Switch active branch" className="h-9 text-xs">
                    <SelectValue placeholder="Select branch" />
                  </SelectTrigger>
                  <SelectContent>
                    {shell.canViewAllBranches && shell.branches.length > 1 ? (
                      <SelectItem value="all">
                        All Branches ({shell.branches.length})
                      </SelectItem>
                    ) : null}
                    {shell.branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.name} ({branch.code})
                        {branch.isHeadquarters ? " · HQ" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="blue" className="hidden sm:inline-flex">
                Core HR Active
              </Badge>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
