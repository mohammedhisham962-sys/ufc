# Gym HRMS — Phase 1 Setup & Verification Guide

## 1. Prerequisites
- Node.js 20+ (verified on v24.18.0)
- A Supabase project (Cloud or local Supabase CLI)

## 2. Environment Variables
Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in:
- `NEXT_PUBLIC_APP_URL` (e.g. `http://localhost:3000`)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (**server-only**, never expose to client)

## 3. Apply PostgreSQL Migrations
Run the SQL migrations in order in your Supabase SQL Editor or via Supabase CLI:
1. `supabase/migrations/202612080001_phase1_foundation.sql`
2. `supabase/migrations/202612080002_bootstrap_and_storage_rls.sql`

These migrations create:
- Core multi-tenant tables (`organizations`, `branches`, `organization_modules`, `user_profiles`, `permissions`, `roles`, `role_permissions`, `organization_members`, `member_branch_access`, `audit_logs`)
- `SECURITY DEFINER` RLS helpers (`auth_is_super_admin`, `auth_is_org_member`, `auth_has_org_permission`, `auth_has_branch_access`)
- Strict RLS policies across all tables and tenant-prefixed Storage buckets (`org-assets`, `avatars`, `employee-documents`)
- Privilege escalation trigger preventing non-service-role updates to `is_super_admin`
- Seeded canonical permissions and global system/industry roles (`super_admin`, `org_owner`, `hr_admin`, `manager`, `accountant`, `employee`, `gym_trainer`, `front_desk`, `clinician`, `faculty`, `store_manager`)
- Atomic `bootstrap_organization` RPC

## 4. Verify Phase 1
```bash
npm run typecheck
npm test
npm run lint
npm run build
npm run dev
```

Check `GET /api/health` to confirm `supabasePublicEnv`, `supabaseAdminEnv`, `databaseReachable`, and `schemaSeeded` all report `true`.
