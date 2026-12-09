import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { LoginForm } from "@/components/auth/login-form";
import { isSupabaseAdminConfigured } from "@/lib/env";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("Soft Aurora UI & Client Safety", () => {
  it("never exposes admin configuration in browser/jsdom runtime", () => {
    expect(isSupabaseAdminConfigured()).toBe(false);
  });

  it("renders EmptyState with accessible title and description", () => {
    render(
      <EmptyState
        icon={Building2}
        title="No branches found"
        description="Add a branch to organize teams."
      />
    );
    expect(screen.getByText("No branches found")).toBeInTheDocument();
    expect(screen.getByText("Add a branch to organize teams.")).toBeInTheDocument();
  });

  it("disables login submission when Supabase is not yet configured", () => {
    render(<LoginForm supabaseReady={false} />);
    const submitBtn = screen.getByRole("button", { name: /sign in to workspace/i });
    expect(submitBtn).toBeDisabled();
  });
});
