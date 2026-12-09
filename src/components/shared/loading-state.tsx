import { cn } from "@/lib/utils";

export function LoadingCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading content"
      className={cn(
        "rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4 animate-pulse",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <div className="h-4 w-32 rounded-lg bg-slate-200/70" />
        <div className="h-6 w-16 rounded-full bg-violet-100/70" />
      </div>
      <div className="h-8 w-24 rounded-lg bg-slate-200/60" />
      <div className="h-3 w-48 rounded-lg bg-slate-100" />
    </div>
  );
}

export function DashboardLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <LoadingCardSkeleton />
        <LoadingCardSkeleton />
        <LoadingCardSkeleton />
        <LoadingCardSkeleton />
      </div>
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-3 animate-pulse">
        <div className="h-5 w-44 rounded-lg bg-slate-200/70" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}
