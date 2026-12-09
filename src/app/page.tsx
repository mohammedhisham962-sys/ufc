import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Dumbbell,
  GitBranch,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { INDUSTRIES } from "@/lib/rbac/modules";
import { getTenantContext } from "@/lib/auth/context";

export default async function HomePage() {
  const ctx = await getTenantContext();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl aurora-button-gradient text-white font-bold shadow-sm shadow-violet-500/20">
              G
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                Gym HRMS
              </span>
              <span className="ml-2 hidden sm:inline-block rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 border border-violet-200/80">
                Universal Multi-Tenant SaaS
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2.5">
            {ctx ? (
              <Button asChild>
                <Link href="/dashboard">
                  Open Workspace
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button asChild>
                  <Link href="/register">
                    Register Organization
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 lg:px-8 lg:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="violet" className="mb-5 px-3.5 py-1 text-xs">
              <Sparkles className="size-3.5" />
              Phase 1 Live · Foundation, Multi-Tenancy, Branches & RBAC
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl leading-[1.1]">
              One Universal HRMS.{" "}
              <span className="aurora-gradient-text">
                Built for Gyms, Tech & Every Modern Organization.
              </span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed">
              Manage isolated organizations, multi-branch operations, granular
              role-based access control, and configurable industry suites—with
              strict PostgreSQL Row Level Security at every layer.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Button size="lg" asChild className="w-full sm:w-auto">
                <Link href="/register">
                  Create Your Organization
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="w-full sm:w-auto"
              >
                <Link href="/login">Sign In to Existing Tenant</Link>
              </Button>
            </div>
          </div>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: ShieldCheck,
                title: "Tenant & RLS Isolation",
                desc: "Every query is scoped by organization_id and branch_id with enforced PostgreSQL Row Level Security.",
                tone: "bg-violet-50 text-violet-700",
              },
              {
                icon: GitBranch,
                title: "Multi-Branch Operations",
                desc: "Operate headquarters, regional studios, clinics, or retail stores with branch-level access.",
                tone: "bg-sky-50 text-sky-700",
              },
              {
                icon: Lock,
                title: "Fine-Grained RBAC",
                desc: "System, industry, and custom roles across Super Admin, Owner, HR Admin, Manager, Accountant & Staff.",
                tone: "bg-purple-50 text-purple-700",
              },
              {
                icon: Layers,
                title: "Modular Industry Suites",
                desc: "Enable Gym Members, Trainers & Workouts only when needed—never forced on IT, agencies, or schools.",
                tone: "bg-indigo-50 text-indigo-700",
              },
            ].map((item) => (
              <Card key={item.title} className="border-slate-200/80">
                <CardHeader>
                  <div
                    className={`mb-2 flex size-10 items-center justify-center rounded-xl ${item.tone}`}
                  >
                    <item.icon className="size-5" />
                  </div>
                  <CardTitle>{item.title}</CardTitle>
                  <CardDescription>{item.desc}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-violet-200/70 bg-gradient-to-br from-white via-violet-50/40 to-sky-50/50 p-6 sm:p-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <Badge variant="blue" className="mb-2">
                  <Building2 className="size-3.5" />
                  Industry Presets
                </Badge>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Tailored Modules Without Rigid Lock-In
                </h2>
                <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                  Select your industry during organization registration to
                  automatically configure relevant HR modules and recommended roles.
                </p>
              </div>
              <Button variant="secondary" asChild>
                <Link href="/register">Configure Workspace</Link>
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {INDUSTRIES.map((ind) => (
                <Card
                  key={ind.id}
                  className="bg-white/95 border-slate-200/80 hover:border-violet-300 transition-colors"
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant={ind.id === "gym_fitness" ? "violet" : "neutral"}
                      >
                        {ind.accentLabel}
                      </Badge>
                      {ind.id === "gym_fitness" ? (
                        <Dumbbell className="size-4 text-violet-600" />
                      ) : (
                        <Users className="size-4 text-slate-400" />
                      )}
                    </div>
                    <CardTitle className="mt-2 text-sm">{ind.label}</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {ind.tagline}
                    </p>
                    <div className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-violet-700">
                      <CheckCircle2 className="size-3.5" />
                      <span>{ind.defaultModules.length} preset modules</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/70 bg-white/70 py-6 text-center text-xs text-slate-500">
        Gym HRMS · Multi-Tenant SaaS Foundation · Next.js + Supabase + PostgreSQL RLS
      </footer>
    </div>
  );
}
