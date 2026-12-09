-- =============================================================================
-- Gym HRMS — Phase 1 Database Foundation Migration
-- Multi-tenancy (organizations, branches), RBAC, configurable modules,
-- user profiles, immutable audit logs, storage buckets, and strict RLS.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Core Tables
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  industry text NOT NULL CHECK (
    industry IN (
      'gym_fitness',
      'it_software',
      'startup',
      'agency',
      'retail',
      'healthcare',
      'education',
      'other'
    )
  ),
  legal_name text,
  email text,
  phone text,
  website text,
  logo_path text,
  timezone text NOT NULL DEFAULT 'UTC',
  currency text NOT NULL DEFAULT 'USD',
  subscription_tier text NOT NULL DEFAULT 'starter' CHECK (
    subscription_tier IN ('starter', 'growth', 'enterprise')
  ),
  status text NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'suspended', 'archived')
  ),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  code text NOT NULL CHECK (code ~ '^[A-Z0-9_-]{2,24}$'),
  is_headquarters boolean NOT NULL DEFAULT false,
  email text,
  phone text,
  address_line1 text,
  address_line2 text,
  city text,
  state text,
  postal_code text,
  country text NOT NULL DEFAULT 'US',
  timezone text NOT NULL DEFAULT 'UTC',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_branches_org_code UNIQUE (organization_id, code)
);

-- Guarantee at most one headquarters branch per organization
CREATE UNIQUE INDEX IF NOT EXISTS uq_branches_hq_per_org
  ON public.branches (organization_id)
  WHERE is_headquarters = true;

CREATE INDEX IF NOT EXISTS idx_branches_org_id ON public.branches (organization_id);

CREATE TABLE IF NOT EXISTS public.organization_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  module_key text NOT NULL CHECK (module_key ~ '^[a-z0-9_]+$'),
  enabled boolean NOT NULL DEFAULT true,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_org_modules_org_key UNIQUE (organization_id, module_key)
);

CREATE INDEX IF NOT EXISTS idx_org_modules_org_id ON public.organization_modules (organization_id);

CREATE TABLE IF NOT EXISTS public.user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 1),
  avatar_path text,
  phone text,
  is_super_admin boolean NOT NULL DEFAULT false,
  default_organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  default_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON public.user_profiles (lower(email));

CREATE TABLE IF NOT EXISTS public.permissions (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9_]+:[a-z0-9_]+$'),
  module_key text NOT NULL,
  description text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9_]+$'),
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  description text,
  scope text NOT NULL DEFAULT 'organization' CHECK (
    scope IN ('platform', 'organization', 'branch')
  ),
  industry_tag text,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_roles_org_slug UNIQUE (organization_id, slug)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_roles_global_slug
  ON public.roles (slug)
  WHERE organization_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_roles_org_id ON public.roles (organization_id);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES public.permissions(key) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_key)
);

CREATE TABLE IF NOT EXISTS public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  primary_branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  all_branches boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (
    status IN ('invited', 'active', 'suspended')
  ),
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  joined_at timestamptz DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_org_members_org_user UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user_id ON public.organization_members (user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org_id ON public.organization_members (organization_id);

CREATE TABLE IF NOT EXISTS public.member_branch_access (
  member_id uuid NOT NULL REFERENCES public.organization_members(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  PRIMARY KEY (member_id, branch_id)
);

CREATE INDEX IF NOT EXISTS idx_member_branch_access_branch ON public.member_branch_access (branch_id);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created
  ON public.audit_logs (organization_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 2. Updated-at & Security Triggers
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'organizations',
    'branches',
    'organization_modules',
    'user_profiles',
    'roles',
    'organization_members'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- Prevent privilege escalation on user_profiles.is_super_admin from non-privileged roles
CREATE OR REPLACE FUNCTION public.prevent_super_admin_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_super_admin IS DISTINCT FROM OLD.is_super_admin THEN
    IF current_setting('role', true) NOT IN ('service_role', 'postgres', 'supabase_admin') THEN
      RAISE EXCEPTION 'Forbidden: cannot modify is_super_admin';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_super_admin_escalation ON public.user_profiles;
CREATE TRIGGER trg_prevent_super_admin_escalation
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_super_admin_escalation();

-- Auto-create user_profiles when a user signs up in Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  resolved_name text;
BEGIN
  resolved_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'User'), '@', 1)
  );

  INSERT INTO public.user_profiles (id, email, full_name, is_super_admin)
  VALUES (NEW.id, COALESCE(NEW.email, ''), resolved_name, false)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(NULLIF(trim(public.user_profiles.full_name), ''), EXCLUDED.full_name);

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 3. Security Helper Functions for RLS (SECURITY DEFINER, non-recursive)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.auth_is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_super_admin FROM public.user_profiles WHERE id = auth.uid()),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.auth_is_org_member(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = p_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.auth_has_org_permission(p_org_id uuid, p_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.auth_is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.organization_members om
    JOIN public.roles r ON r.id = om.role_id
    JOIN public.role_permissions rp ON rp.role_id = r.id
    WHERE om.organization_id = p_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND (r.organization_id IS NULL OR r.organization_id = p_org_id)
      AND rp.permission_key = p_permission
  );
$$;

CREATE OR REPLACE FUNCTION public.auth_has_branch_access(p_org_id uuid, p_branch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.auth_is_super_admin() OR EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = p_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND (
        om.all_branches = true
        OR om.primary_branch_id = p_branch_id
        OR EXISTS (
          SELECT 1
          FROM public.member_branch_access mba
          WHERE mba.member_id = om.id
            AND mba.branch_id = p_branch_id
        )
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- 4. Enable & Enforce Row Level Security (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_branch_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- organizations
DROP POLICY IF EXISTS org_select_member ON public.organizations;
CREATE POLICY org_select_member ON public.organizations
  FOR SELECT TO authenticated
  USING (public.auth_is_super_admin() OR public.auth_is_org_member(id));

DROP POLICY IF EXISTS org_update_authorized ON public.organizations;
CREATE POLICY org_update_authorized ON public.organizations
  FOR UPDATE TO authenticated
  USING (public.auth_has_org_permission(id, 'org:update'))
  WITH CHECK (public.auth_has_org_permission(id, 'org:update'));

DROP POLICY IF EXISTS org_delete_super_admin ON public.organizations;
CREATE POLICY org_delete_super_admin ON public.organizations
  FOR DELETE TO authenticated
  USING (public.auth_is_super_admin());

-- branches
DROP POLICY IF EXISTS branches_select_access ON public.branches;
CREATE POLICY branches_select_access ON public.branches
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_is_org_member(organization_id)
      AND (
        public.auth_has_org_permission(organization_id, 'branches:read')
        OR public.auth_has_branch_access(organization_id, id)
      )
    )
  );

DROP POLICY IF EXISTS branches_insert_authorized ON public.branches;
CREATE POLICY branches_insert_authorized ON public.branches
  FOR INSERT TO authenticated
  WITH CHECK (public.auth_has_org_permission(organization_id, 'branches:create'));

DROP POLICY IF EXISTS branches_update_authorized ON public.branches;
CREATE POLICY branches_update_authorized ON public.branches
  FOR UPDATE TO authenticated
  USING (public.auth_has_org_permission(organization_id, 'branches:update'))
  WITH CHECK (public.auth_has_org_permission(organization_id, 'branches:update'));

DROP POLICY IF EXISTS branches_delete_authorized ON public.branches;
CREATE POLICY branches_delete_authorized ON public.branches
  FOR DELETE TO authenticated
  USING (public.auth_has_org_permission(organization_id, 'branches:delete'));

-- organization_modules
DROP POLICY IF EXISTS org_modules_select_member ON public.organization_modules;
CREATE POLICY org_modules_select_member ON public.organization_modules
  FOR SELECT TO authenticated
  USING (public.auth_is_super_admin() OR public.auth_is_org_member(organization_id));

DROP POLICY IF EXISTS org_modules_manage ON public.organization_modules;
CREATE POLICY org_modules_manage ON public.organization_modules
  FOR ALL TO authenticated
  USING (public.auth_has_org_permission(organization_id, 'modules:manage'))
  WITH CHECK (public.auth_has_org_permission(organization_id, 'modules:manage'));

-- user_profiles
DROP POLICY IF EXISTS profiles_select_self_or_peer ON public.user_profiles;
CREATE POLICY profiles_select_self_or_peer ON public.user_profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.auth_is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.organization_members om_self
      JOIN public.organization_members om_peer
        ON om_self.organization_id = om_peer.organization_id
      WHERE om_self.user_id = auth.uid()
        AND om_self.status = 'active'
        AND om_peer.user_id = public.user_profiles.id
    )
  );

DROP POLICY IF EXISTS profiles_update_self ON public.user_profiles;
CREATE POLICY profiles_update_self ON public.user_profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.auth_is_super_admin())
  WITH CHECK (
    (id = auth.uid() OR public.auth_is_super_admin())
    AND (
      default_organization_id IS NULL
      OR public.auth_is_super_admin()
      OR public.auth_is_org_member(default_organization_id)
    )
  );

-- permissions (read-only reference catalog for authenticated users)
DROP POLICY IF EXISTS permissions_select_all ON public.permissions;
CREATE POLICY permissions_select_all ON public.permissions
  FOR SELECT TO authenticated
  USING (true);

-- roles
DROP POLICY IF EXISTS roles_select_accessible ON public.roles;
CREATE POLICY roles_select_accessible ON public.roles
  FOR SELECT TO authenticated
  USING (
    organization_id IS NULL
    OR public.auth_is_super_admin()
    OR public.auth_is_org_member(organization_id)
  );

DROP POLICY IF EXISTS roles_insert_custom ON public.roles;
CREATE POLICY roles_insert_custom ON public.roles
  FOR INSERT TO authenticated
  WITH CHECK (
    public.auth_is_super_admin()
    OR (
      organization_id IS NOT NULL
      AND is_system = false
      AND public.auth_has_org_permission(organization_id, 'roles:manage')
    )
  );

DROP POLICY IF EXISTS roles_update_custom ON public.roles;
CREATE POLICY roles_update_custom ON public.roles
  FOR UPDATE TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      organization_id IS NOT NULL
      AND is_system = false
      AND public.auth_has_org_permission(organization_id, 'roles:manage')
    )
  )
  WITH CHECK (
    public.auth_is_super_admin()
    OR (
      organization_id IS NOT NULL
      AND is_system = false
      AND public.auth_has_org_permission(organization_id, 'roles:manage')
    )
  );

DROP POLICY IF EXISTS roles_delete_custom ON public.roles;
CREATE POLICY roles_delete_custom ON public.roles
  FOR DELETE TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      organization_id IS NOT NULL
      AND is_system = false
      AND public.auth_has_org_permission(organization_id, 'roles:manage')
    )
  );

-- role_permissions
DROP POLICY IF EXISTS role_permissions_select ON public.role_permissions;
CREATE POLICY role_permissions_select ON public.role_permissions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_id
        AND (r.organization_id IS NULL OR public.auth_is_super_admin() OR public.auth_is_org_member(r.organization_id))
    )
  );

DROP POLICY IF EXISTS role_permissions_manage ON public.role_permissions;
CREATE POLICY role_permissions_manage ON public.role_permissions
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_id
        AND (
          public.auth_is_super_admin()
          OR (r.organization_id IS NOT NULL AND r.is_system = false AND public.auth_has_org_permission(r.organization_id, 'roles:manage'))
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_id
        AND (
          public.auth_is_super_admin()
          OR (r.organization_id IS NOT NULL AND r.is_system = false AND public.auth_has_org_permission(r.organization_id, 'roles:manage'))
        )
    )
  );

-- organization_members
DROP POLICY IF EXISTS org_members_select ON public.organization_members;
CREATE POLICY org_members_select ON public.organization_members
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR user_id = auth.uid()
    OR public.auth_has_org_permission(organization_id, 'team:read')
  );

DROP POLICY IF EXISTS org_members_manage ON public.organization_members;
CREATE POLICY org_members_manage ON public.organization_members
  FOR ALL TO authenticated
  USING (public.auth_has_org_permission(organization_id, 'team:manage'))
  WITH CHECK (public.auth_has_org_permission(organization_id, 'team:manage'));

-- member_branch_access
DROP POLICY IF EXISTS member_branch_access_select ON public.member_branch_access;
CREATE POLICY member_branch_access_select ON public.member_branch_access
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.id = member_id
        AND (
          public.auth_is_super_admin()
          OR om.user_id = auth.uid()
          OR public.auth_has_org_permission(om.organization_id, 'team:read')
        )
    )
  );

DROP POLICY IF EXISTS member_branch_access_manage ON public.member_branch_access;
CREATE POLICY member_branch_access_manage ON public.member_branch_access
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.id = member_id
        AND public.auth_has_org_permission(om.organization_id, 'team:manage')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.id = member_id
        AND public.auth_has_org_permission(om.organization_id, 'team:manage')
    )
  );

-- audit_logs (append-only for authorized actors; never updated or deleted by clients)
DROP POLICY IF EXISTS audit_logs_select ON public.audit_logs;
CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (organization_id IS NOT NULL AND public.auth_has_org_permission(organization_id, 'audit:read'))
  );

DROP POLICY IF EXISTS audit_logs_insert ON public.audit_logs;
CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_user_id = auth.uid()
    AND (
      public.auth_is_super_admin()
      OR (organization_id IS NOT NULL AND public.auth_is_org_member(organization_id))
    )
  );

-- -----------------------------------------------------------------------------
-- 5. Seed Canonical Permissions & Global System/Industry Roles
-- -----------------------------------------------------------------------------

INSERT INTO public.permissions (key, module_key, description) VALUES
  ('org:read', 'core_hr', 'View organization settings and profile'),
  ('org:update', 'core_hr', 'Update organization profile, timezone, and currency'),
  ('modules:manage', 'core_hr', 'Enable, disable, or configure industry and HR modules'),
  ('branches:read', 'branches', 'View branch locations and details'),
  ('branches:create', 'branches', 'Create new organization branches'),
  ('branches:update', 'branches', 'Edit existing branch information or headquarters flag'),
  ('branches:delete', 'branches', 'Deactivate or remove branches'),
  ('roles:read', 'rbac', 'View roles and permission matrix'),
  ('roles:manage', 'rbac', 'Create and edit custom organization roles'),
  ('team:read', 'rbac', 'View organization team members and branch assignments'),
  ('team:invite', 'rbac', 'Invite new members to the organization'),
  ('team:manage', 'rbac', 'Assign roles, branches, and suspend or activate members'),
  ('audit:read', 'rbac', 'Inspect immutable organization audit logs'),
  ('employees:read', 'core_hr', 'View employee directory and profiles'),
  ('employees:manage', 'core_hr', 'Create and manage employee records'),
  ('attendance:read', 'attendance', 'View attendance logs'),
  ('attendance:manage', 'attendance', 'Manage and approve attendance corrections'),
  ('leave:read', 'leave', 'View leave requests and balances'),
  ('leave:approve', 'leave', 'Approve or reject employee leave requests'),
  ('shifts:manage', 'shifts', 'Create and assign shift rosters'),
  ('payroll:read', 'payroll', 'View payroll runs and payslips'),
  ('payroll:manage', 'payroll', 'Process payroll and manage compensation'),
  ('expenses:read', 'expenses', 'View expense claims'),
  ('expenses:approve', 'expenses', 'Approve or reimburse expense claims'),
  ('assets:manage', 'assets', 'Manage organization assets and assignments'),
  ('recruitment:manage', 'recruitment', 'Manage job postings and candidates'),
  ('performance:manage', 'performance', 'Manage goals and performance review cycles'),
  ('analytics:read', 'analytics', 'View organization analytics and reports'),
  ('gym_members:read', 'gym_members', 'View gym members and membership statuses'),
  ('gym_members:manage', 'gym_members', 'Manage gym members, memberships, and check-ins'),
  ('gym_workouts:manage', 'gym_workouts', 'Create and assign workout plans and trainer schedules')
ON CONFLICT (key) DO UPDATE
  SET module_key = EXCLUDED.module_key,
      description = EXCLUDED.description;

-- Insert global template roles (organization_id IS NULL)
INSERT INTO public.roles (organization_id, slug, name, description, scope, industry_tag, is_system)
VALUES
  (NULL, 'super_admin', 'Super Admin', 'Platform-wide administrator across all tenants', 'platform', NULL, true),
  (NULL, 'org_owner', 'Organization Owner', 'Full administrative control over organization, branches, billing, and modules', 'organization', NULL, true),
  (NULL, 'hr_admin', 'HR Admin', 'Manages people operations, branches, roles, attendance, leave, and recruitment', 'organization', NULL, true),
  (NULL, 'manager', 'Branch / Team Manager', 'Oversees assigned branches, team schedules, attendance, and leave approvals', 'branch', NULL, true),
  (NULL, 'accountant', 'Accountant', 'Manages payroll runs, expense approvals, and financial analytics', 'organization', NULL, true),
  (NULL, 'employee', 'Employee', 'Standard self-service access for attendance, leave, payslips, and expenses', 'branch', NULL, true),
  (NULL, 'gym_trainer', 'Gym Trainer', 'Industry role: manages assigned gym members, workout plans, and member attendance', 'branch', 'gym_fitness', true),
  (NULL, 'front_desk', 'Front Desk Coordinator', 'Industry role: handles branch check-ins, member onboarding, and shift coordination', 'branch', 'gym_fitness', true),
  (NULL, 'clinician', 'Clinician / Doctor', 'Industry role: clinical staff with branch shift and patient-care roster access', 'branch', 'healthcare', true),
  (NULL, 'faculty', 'Faculty / Teacher', 'Industry role: academic staff with branch schedule and leave access', 'branch', 'education', true),
  (NULL, 'store_manager', 'Store Manager', 'Industry role: manages retail branch shifts, staff attendance, and store assets', 'branch', 'retail', true)
ON CONFLICT DO NOTHING;

-- Map permissions to global template roles
WITH role_map (role_slug, perm_key) AS (
  -- super_admin gets everything
  SELECT 'super_admin', key FROM public.permissions
  UNION ALL
  -- org_owner gets everything
  SELECT 'org_owner', key FROM public.permissions
  UNION ALL
  -- hr_admin
  SELECT 'hr_admin', unnest(ARRAY[
    'org:read','branches:read','branches:create','branches:update',
    'roles:read','roles:manage','team:read','team:invite','team:manage','audit:read',
    'employees:read','employees:manage','attendance:read','attendance:manage',
    'leave:read','leave:approve','shifts:manage','recruitment:manage','performance:manage',
    'assets:manage','analytics:read','gym_members:read','gym_members:manage'
  ])
  UNION ALL
  -- manager
  SELECT 'manager', unnest(ARRAY[
    'org:read','branches:read','team:read','employees:read',
    'attendance:read','attendance:manage','leave:read','leave:approve',
    'shifts:manage','expenses:read','expenses:approve','performance:manage','analytics:read'
  ])
  UNION ALL
  -- accountant
  SELECT 'accountant', unnest(ARRAY[
    'org:read','branches:read','team:read','employees:read',
    'payroll:read','payroll:manage','expenses:read','expenses:approve','analytics:read'
  ])
  UNION ALL
  -- employee
  SELECT 'employee', unnest(ARRAY[
    'org:read','branches:read','attendance:read','leave:read','expenses:read'
  ])
  UNION ALL
  -- gym_trainer
  SELECT 'gym_trainer', unnest(ARRAY[
    'org:read','branches:read','attendance:read','leave:read',
    'gym_members:read','gym_members:manage','gym_workouts:manage'
  ])
  UNION ALL
  -- front_desk
  SELECT 'front_desk', unnest(ARRAY[
    'org:read','branches:read','attendance:read','leave:read',
    'gym_members:read','gym_members:manage'
  ])
  UNION ALL
  -- clinician
  SELECT 'clinician', unnest(ARRAY[
    'org:read','branches:read','attendance:read','leave:read','shifts:manage'
  ])
  UNION ALL
  -- faculty
  SELECT 'faculty', unnest(ARRAY[
    'org:read','branches:read','attendance:read','leave:read'
  ])
  UNION ALL
  -- store_manager
  SELECT 'store_manager', unnest(ARRAY[
    'org:read','branches:read','team:read','employees:read',
    'attendance:read','attendance:manage','leave:read','leave:approve',
    'shifts:manage','assets:manage'
  ])
)
INSERT INTO public.role_permissions (role_id, permission_key)
SELECT r.id, rm.perm_key
FROM role_map rm
JOIN public.roles r ON r.slug = rm.role_slug AND r.organization_id IS NULL
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 6. Supabase Storage Buckets & Tenant-Scoped Policies (safe if storage schema exists)
-- -----------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'storage') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      ('org-assets', 'org-assets', false, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
      ('avatars', 'avatars', false, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp']),
      ('employee-documents', 'employee-documents', false, 15728640, ARRAY['application/pdf', 'image/png', 'image/jpeg'])
    ON CONFLICT (id) DO NOTHING;
  END IF;
END;
$$;
