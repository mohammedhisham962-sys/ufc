# Gym HRMS — Master Development Plan & Architecture

**Platform:** Gym HRMS (Universal Multi-Tenant HRMS & Business Management SaaS)  
**Stack:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Supabase Auth, PostgreSQL, Row Level Security (RLS), Supabase Storage, PWA  
**Design System:** Light Soft Aurora UI (white surfaces, subtle lavender, sky-blue, and violet aurora accents)

---

## 1. Architectural Principles

1. **Universal Core + Configurable Industry Modules:**  
   Every organization gets the core HR & Business suite (Branches, RBAC, Employees, Attendance, Leave, Shifts, Payroll, Expenses, Assets, Performance, Recruitment, Analytics, Notifications). Industry modules—such as the **Gym & Fitness Suite** (Members, Membership Plans, Trainers, Workout Plans, Member Attendance)—are stored per-tenant in `organization_modules` and gated in both UI navigation and server-side API/RLS checks. Non-gym organizations never see mandatory gym fields or UI.
2. **Defense-in-Depth Multi-Tenancy & Security:**
   - Every tenant-owned table enforces `organization_id` (and `branch_id` where branch-scoped).
   - PostgreSQL Row Level Security (`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`) uses `SECURITY DEFINER` helper functions (`auth_is_super_admin()`, `auth_org_ids()`, `auth_has_permission(...)`) tied to `auth.uid()`.
   - Server Actions & Route Handlers validate input with **Zod**, verify authenticated session via `@supabase/ssr`, enforce RBAC server-side before mutating data, and log sensitive actions to `audit_logs`.
   - Service role keys (`SUPABASE_SERVICE_ROLE_KEY`) are strictly server-only, never exposed to client bundles, and used only in tightly scoped administrative flows (e.g., atomic organization onboarding bootstrap, verified webhooks).
3. **PWA & Responsive Experience:**
   - Web App Manifest, adaptive icons, service worker for static shell caching and offline fallback, responsive sidebar drawer on mobile, collapsible rail on tablet/desktop.

---

## 2. Target Folder Structure

```text
gym-hrms/
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DEVELOPMENT_PLAN.md
│   └── PHASE_1_SETUP.md
├── public/
│   ├── icons/                      # PWA icons (192x192, 512x512, maskable)
│   ├── manifest.webmanifest        # PWA manifest
│   └── sw.js                       # Service worker (offline shell & caching)
├── src/
│   ├── app/
│   │   ├── (auth)/                 # Public auth routes (Soft Aurora split/card layout)
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx   # User + Organization Onboarding
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── reset-password/page.tsx
│   │   ├── (dashboard)/            # Protected multi-tenant workspace
│   │   │   ├── layout.tsx          # Tenant context loader, Soft Aurora shell
│   │   │   ├── dashboard/page.tsx  # Phase 1 tenant overview & health summary
│   │   │   ├── branches/page.tsx   # Multi-branch management
│   │   │   ├── roles/page.tsx      # RBAC roles & permission matrix
│   │   │   ├── team/page.tsx       # Org members, role & branch assignments
│   │   │   ├── settings/
│   │   │   │   ├── organization/page.tsx
│   │   │   │   └── modules/page.tsx
│   │   │   └── audit-logs/page.tsx # Immutable security & tenant audit log
│   │   ├── api/
│   │   │   ├── auth/callback/route.ts
│   │   │   ├── health/route.ts     # Environment & Supabase connectivity check
│   │   │   └── tenants/switch/route.ts
│   │   ├── offline/page.tsx        # PWA offline fallback route
│   │   ├── globals.css             # Soft Aurora design tokens & utilities
│   │   ├── layout.tsx              # Root layout, fonts, PWA registration, Toaster
│   │   └── page.tsx                # Product landing & quick portal entry
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives (Button, Card, Table, Dialog, etc.)
│   │   ├── layout/                 # AuroraShell, Sidebar, Topbar, OrgBranchSwitcher, MobileNav
│   │   ├── auth/                   # LoginForm, RegisterOrgForm, ForgotPasswordForm
│   │   ├── branches/               # BranchList, BranchFormDialog
│   │   ├── rbac/                   # RoleMatrix, TeamMemberTable, InviteMemberDialog
│   │   ├── shared/                 # EmptyState, LoadingState, ErrorBoundary, StatusBadge, AuroraCard
│   │   └── pwa/                    # PwaRegistrar, InstallPromptBanner
│   ├── lib/
│   │   ├── env.ts                  # Validated public & server environment configuration
│   │   ├── supabase/
│   │   │   ├── client.ts           # Browser Supabase client
│   │   │   ├── server.ts           # Server Component / Server Action SSR client
│   │   │   ├── admin.ts            # Server-only service role client
│   │   │   └── middleware.ts       # Session refresh & route protection
│   │   ├── auth/
│   │   │   ├── context.ts          # Active user, org, branch, permissions resolver
│   │   │   └── guards.ts           # Server-side RBAC & tenant isolation guards
│   │   ├── rbac/
│   │   │   ├── permissions.ts      # Canonical permission keys & industry role presets
│   │   │   └── modules.ts          # Industry presets & configurable module registry
│   │   ├── audit/
│   │   │   └── logger.ts           # Structured audit log writer
│   │   ├── validations/            # Zod schemas (auth, org, branches, rbac)
│   │   └── utils.ts                # Tailwind cn(), formatting, error helpers
│   ├── types/
│   │   └── database.ts             # Strictly typed PostgreSQL/Supabase schema types
│   └── middleware.ts               # Next.js middleware for Supabase Auth & headers
├── supabase/
│   ├── config.toml                 # Supabase CLI project configuration
│   ├── migrations/
│   │   └── 202612080001_phase1_foundation.sql
│   └── seed.sql                    # Optional reference seed (system roles & permissions)
├── tests/
│   ├── unit/
│   │   ├── rbac.test.ts
│   │   ├── validations.test.ts
│   │   └── tenant-isolation.test.ts
│   └── setup.ts
├── .env.example
├── components.json                 # shadcn/ui configuration
├── next.config.ts
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## 3. Phased Implementation Roadmap

### Phase 1: Project Foundation, Auth, Multi-Tenancy, Branches & RBAC *(Current Phase)*
- Next.js + TypeScript + Tailwind CSS + shadcn/ui + Soft Aurora design system + PWA shell.
- Environment configuration & health verification (`/api/health`).
- PostgreSQL schema & strict RLS migrations:
  - `organizations`, `branches`, `user_profiles`, `roles`, `permissions`, `role_permissions`, `organization_members`, `organization_modules`, `audit_logs`.
- Supabase Auth flows: Sign up with Organization Onboarding (industry selection & automatic module presets), Sign in, Forgot/Reset Password, Session Middleware, Sign out.
- Multi-tenancy & branch context switching (active org + active branch persisted safely via validated cookies/session).
- Branches management (Create, Read, Update, Deactivate, Headquarters assignment).
- RBAC engine:
  - System roles (`super_admin`, `org_owner`, `hr_admin`, `manager`, `accountant`, `employee`)
  - Industry-specific role templates (`gym_trainer`, `front_desk`, `clinician`, `faculty`, `store_manager`, etc.)
  - Custom organization roles & fine-grained permission matrix
  - Member role & branch assignment + audit logging
- Comprehensive unit tests, typecheck, lint, and production build verification.

### Phase 2: Core HR — Employees, Attendance, Shifts & Leave Management
- Employee directory, profiles, departments, designations, employment contracts, and secure document storage in Supabase Storage (RLS-protected storage buckets scoped by `organization_id`).
- Shift templates, weekly/monthly shift scheduling, and branch coverage views.
- Employee attendance (clock-in/out, break tracking, late/overtime calculation, correction requests).
- Leave policies, accrual balances, leave requests, and multi-level Manager/HR approvals.

### Phase 3: Payroll, Expenses, Assets & Verified Payment Webhooks
- Compensation structures, allowances, deductions, tax/statutory rules, pay run processing, and downloadable PDF payslips.
- Expense claims with receipt storage and Accountant/Manager approval workflows.
- Company asset registry, assignment lifecycle, and maintenance tracking.
- SaaS subscription & billing webhooks (cryptographically verified Stripe/Razorpay webhook signatures, idempotency table, plan limits).

### Phase 4: Recruitment, Performance, Analytics & Notifications
- Recruitment / ATS pipeline (job postings, applicants, interview stages, offer letters).
- Performance management (OKRs/KPIs, review cycles, self & manager appraisals).
- Organization & branch analytics dashboards with interactive Soft Aurora charts and CSV/PDF exports.
- Real-time & in-app notification center, preferences, and scheduled alerts.

### Phase 5: Configurable Industry-Specific Modules (Gym & Beyond)
- **Gym & Fitness Suite** (only active when enabled in `organization_modules`):
  - Gym Members directory & profiles
  - Membership plans, renewals, freezes & payment tracking
  - Trainers & client assignment
  - Workout plans, exercise libraries & progress logs
  - Member check-in & attendance tracking (QR / front-desk check-in)
- Industry module extensions for **Healthcare**, **Education**, **Retail**, and **IT/Agencies** (specialized compliance fields & workflows).
- End-to-end integration tests, security audit, and deployment checklist.
