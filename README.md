# Gym HRMS

Universal Multi-Tenant HRMS & Business Management SaaS platform built with Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Supabase Auth, PostgreSQL, Row Level Security (RLS), Supabase Storage, and PWA support.

## Supported Organizations
- Gyms & Fitness Centers (optional Gym Suite: members, memberships, trainers, workout plans, member check-ins)
- IT & Software Companies
- Startups & Scale-ups
- Agencies & Studios
- Retail & Multi-Store Businesses
- Hospitals & Clinics
- Educational Institutions
- Other Organizations

## Phase 1 Implemented Capabilities
- **Project Foundation & Soft Aurora Light UI**: Responsive desktop/tablet/mobile shell, accessible controls, PWA manifest + service worker.
- **Database & Security**: PostgreSQL schema + RLS migrations (`supabase/migrations/`), strictly typed `Database` interface (`src/types/database.ts`), server-only admin client (`src/lib/supabase/admin.ts`), SSR middleware (`src/middleware.ts`), immutable `audit_logs`.
- **Authentication & Organization Onboarding**: Sign in, Organization registration with industry preset & HQ branch bootstrap, Forgot/Reset Password, PKCE auth callback.
- **Multi-Tenancy & Branches**: Organization switcher, branch switcher, full branch CRUD with single-HQ enforcement.
- **RBAC & Module Configuration**: System, industry-specific, and custom roles; fine-grained permission matrix; team invitations & branch-scoped access assignments; per-organization module toggles.

## Quick Start
See [docs/PHASE_1_SETUP.md](./docs/PHASE_1_SETUP.md).
