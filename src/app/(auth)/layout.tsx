import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6 lg:p-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl aurora-button-gradient text-white font-bold shadow-sm shadow-violet-500/20">
            G
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900">
            Gym HRMS
          </span>
        </Link>
        <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-violet-200/80 bg-white/80 px-3 py-1 text-xs font-medium text-slate-600">
          <ShieldCheck className="size-3.5 text-violet-600" />
          <span>Multi-Tenant RLS Protected</span>
        </div>
      </header>

      <main className="mx-auto my-8 flex w-full max-w-5xl flex-1 items-center justify-center">
        {children}
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-slate-500">
        Gym HRMS · Isolated Tenant Architecture
      </footer>
    </div>
  );
}
