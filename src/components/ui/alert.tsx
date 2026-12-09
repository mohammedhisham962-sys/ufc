import * as React from "react";
import { cn } from "@/lib/utils";

function Alert({
  className,
  variant = "info",
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "info" | "success" | "warning" | "error";
}) {
  const styles = {
    info: "border-sky-200 bg-sky-50/80 text-sky-900",
    success: "border-emerald-200 bg-emerald-50/80 text-emerald-900",
    warning: "border-amber-200 bg-amber-50/90 text-amber-900",
    error: "border-red-200 bg-red-50/85 text-red-900",
  }[variant];

  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
        styles,
        className
      )}
      {...props}
    />
  );
}

function Separator({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="separator"
      className={cn("h-px w-full bg-slate-200/80", className)}
      {...props}
    />
  );
}

export { Alert, Separator };
