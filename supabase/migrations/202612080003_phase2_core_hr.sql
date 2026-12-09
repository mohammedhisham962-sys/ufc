-- =============================================================================
-- Gym HRMS — Phase 2 Core HR Migration
-- Departments, Employees, Employee Documents, Shift Templates & Assignments,
-- Attendance Records, Leave Types, Leave Balances, and Leave Requests
-- with strict multi-tenant organization_id + branch_id RLS.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Departments & Employees
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  code text NOT NULL CHECK (code ~ '^[A-Z0-9_-]{2,24}$'),
  description text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_departments_org_code UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_departments_org ON public.departments (organization_id);

CREATE TABLE IF NOT EXISTS public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  member_id uuid REFERENCES public.organization_members(id) ON DELETE SET NULL,
  employee_code text NOT NULL CHECK (employee_code ~ '^[A-Z0-9_-]{2,32}$'),
  first_name text NOT NULL CHECK (char_length(trim(first_name)) >= 1),
  last_name text NOT NULL CHECK (char_length(trim(last_name)) >= 1),
  email text NOT NULL,
  phone text,
  job_title text NOT NULL CHECK (char_length(trim(job_title)) >= 2),
  employment_type text NOT NULL DEFAULT 'full_time' CHECK (
    employment_type IN ('full_time', 'part_time', 'contract', 'intern', 'freelance')
  ),
  status text NOT NULL DEFAULT 'active' CHECK (
    status IN ('onboarding', 'active', 'on_leave', 'terminated')
  ),
  hire_date date NOT NULL DEFAULT CURRENT_DATE,
  termination_date date,
  manager_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  emergency_contact jsonb NOT NULL DEFAULT '{}'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_employees_org_code UNIQUE (organization_id, employee_code),
  CONSTRAINT uq_employees_org_email UNIQUE (organization_id, email)
);

CREATE INDEX IF NOT EXISTS idx_employees_org_branch ON public.employees (organization_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_employees_user_id ON public.employees (user_id);

CREATE TABLE IF NOT EXISTS public.employee_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  category text NOT NULL DEFAULT 'other' CHECK (
    category IN ('contract', 'id_proof', 'certification', 'tax_form', 'other')
  ),
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes > 0),
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_employee_docs_emp ON public.employee_documents (employee_id);

-- -----------------------------------------------------------------------------
-- 2. Shifts & Scheduling
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.shift_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  code text NOT NULL CHECK (code ~ '^[A-Z0-9_-]{2,24}$'),
  start_time time NOT NULL,
  end_time time NOT NULL,
  break_minutes integer NOT NULL DEFAULT 30 CHECK (break_minutes >= 0 AND break_minutes <= 240),
  grace_minutes integer NOT NULL DEFAULT 10 CHECK (grace_minutes >= 0 AND grace_minutes <= 120),
  color_token text NOT NULL DEFAULT 'violet' CHECK (
    color_token IN ('violet', 'blue', 'lavender', 'emerald', 'amber')
  ),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_shift_templates_org_code UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_shift_templates_org ON public.shift_templates (organization_id);

CREATE TABLE IF NOT EXISTS public.shift_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  shift_template_id uuid REFERENCES public.shift_templates(id) ON DELETE SET NULL,
  shift_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  notes text,
  status text NOT NULL DEFAULT 'scheduled' CHECK (
    status IN ('scheduled', 'completed', 'missed', 'cancelled')
  ),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_shift_assignment_emp_date_start UNIQUE (employee_id, shift_date, start_time)
);

CREATE INDEX IF NOT EXISTS idx_shift_assignments_org_date
  ON public.shift_assignments (organization_id, branch_id, shift_date DESC);

-- -----------------------------------------------------------------------------
-- 3. Staff Attendance
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  shift_assignment_id uuid REFERENCES public.shift_assignments(id) ON DELETE SET NULL,
  attendance_date date NOT NULL DEFAULT CURRENT_DATE,
  clock_in_at timestamptz,
  clock_out_at timestamptz,
  break_minutes integer NOT NULL DEFAULT 0 CHECK (break_minutes >= 0 AND break_minutes <= 360),
  worked_minutes integer NOT NULL DEFAULT 0 CHECK (worked_minutes >= 0),
  overtime_minutes integer NOT NULL DEFAULT 0 CHECK (overtime_minutes >= 0),
  status text NOT NULL DEFAULT 'present' CHECK (
    status IN ('present', 'late', 'half_day', 'absent', 'on_leave')
  ),
  source text NOT NULL DEFAULT 'web' CHECK (
    source IN ('web', 'mobile', 'manual_admin')
  ),
  notes text,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_attendance_emp_date UNIQUE (employee_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_org_date
  ON public.attendance_records (organization_id, branch_id, attendance_date DESC);

-- -----------------------------------------------------------------------------
-- 4. Leave Management
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.leave_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  code text NOT NULL CHECK (code ~ '^[A-Z0-9_-]{2,24}$'),
  annual_allowance_days numeric(5,2) NOT NULL DEFAULT 15 CHECK (annual_allowance_days >= 0),
  requires_approval boolean NOT NULL DEFAULT true,
  is_paid boolean NOT NULL DEFAULT true,
  color_token text NOT NULL DEFAULT 'blue' CHECK (
    color_token IN ('violet', 'blue', 'lavender', 'emerald', 'amber')
  ),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_leave_types_org_code UNIQUE (organization_id, code)
);

CREATE TABLE IF NOT EXISTS public.leave_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type_id uuid NOT NULL REFERENCES public.leave_types(id) ON DELETE CASCADE,
  year integer NOT NULL CHECK (year >= 2020 AND year <= 2100),
  allocated_days numeric(5,2) NOT NULL DEFAULT 0 CHECK (allocated_days >= 0),
  used_days numeric(5,2) NOT NULL DEFAULT 0 CHECK (used_days >= 0),
  pending_days numeric(5,2) NOT NULL DEFAULT 0 CHECK (pending_days >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_leave_balances_emp_type_year UNIQUE (employee_id, leave_type_id, year)
);

CREATE INDEX IF NOT EXISTS idx_leave_balances_org ON public.leave_balances (organization_id, year);

CREATE TABLE IF NOT EXISTS public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  leave_type_id uuid NOT NULL REFERENCES public.leave_types(id) ON DELETE RESTRICT,
  start_date date NOT NULL,
  end_date date NOT NULL,
  total_days numeric(5,2) NOT NULL CHECK (total_days > 0),
  reason text NOT NULL CHECK (char_length(trim(reason)) >= 3),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'rejected', 'cancelled')
  ),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  reviewer_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_leave_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_org_status
  ON public.leave_requests (organization_id, branch_id, status, start_date DESC);

-- -----------------------------------------------------------------------------
-- 5. Updated-at Triggers
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'departments',
    'employees',
    'shift_templates',
    'shift_assignments',
    'attendance_records',
    'leave_types',
    'leave_balances',
    'leave_requests'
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

-- -----------------------------------------------------------------------------
-- 6. Helper for Employee Self-Service Identity
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.auth_is_employee_self(p_employee_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.employees e
    WHERE e.id = p_employee_id
      AND e.user_id = auth.uid()
      AND public.auth_is_org_member(e.organization_id)
  );
$$;

-- -----------------------------------------------------------------------------
-- 7. Enable Row Level Security & Define Strict Policies
-- -----------------------------------------------------------------------------

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

-- departments
DROP POLICY IF EXISTS departments_select ON public.departments;
CREATE POLICY departments_select ON public.departments
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_is_org_member(organization_id)
      AND (branch_id IS NULL OR public.auth_has_branch_access(organization_id, branch_id))
    )
  );

DROP POLICY IF EXISTS departments_manage ON public.departments;
CREATE POLICY departments_manage ON public.departments
  FOR ALL TO authenticated
  USING (public.auth_has_org_permission(organization_id, 'employees:manage'))
  WITH CHECK (public.auth_has_org_permission(organization_id, 'employees:manage'));

-- employees
DROP POLICY IF EXISTS employees_select ON public.employees;
CREATE POLICY employees_select ON public.employees
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR user_id = auth.uid()
    OR (
      public.auth_has_org_permission(organization_id, 'employees:read')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  );

DROP POLICY IF EXISTS employees_manage ON public.employees;
CREATE POLICY employees_manage ON public.employees
  FOR ALL TO authenticated
  USING (
    public.auth_has_org_permission(organization_id, 'employees:manage')
    AND public.auth_has_branch_access(organization_id, branch_id)
  )
  WITH CHECK (
    public.auth_has_org_permission(organization_id, 'employees:manage')
    AND public.auth_has_branch_access(organization_id, branch_id)
  );

-- employee_documents
DROP POLICY IF EXISTS employee_documents_select ON public.employee_documents;
CREATE POLICY employee_documents_select ON public.employee_documents
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR public.auth_is_employee_self(employee_id)
    OR (
      public.auth_has_org_permission(organization_id, 'employees:read')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  );

DROP POLICY IF EXISTS employee_documents_manage ON public.employee_documents;
CREATE POLICY employee_documents_manage ON public.employee_documents
  FOR ALL TO authenticated
  USING (
    public.auth_has_org_permission(organization_id, 'employees:manage')
    AND public.auth_has_branch_access(organization_id, branch_id)
  )
  WITH CHECK (
    public.auth_has_org_permission(organization_id, 'employees:manage')
    AND public.auth_has_branch_access(organization_id, branch_id)
  );

-- shift_templates
DROP POLICY IF EXISTS shift_templates_select ON public.shift_templates;
CREATE POLICY shift_templates_select ON public.shift_templates
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR (
      public.auth_is_org_member(organization_id)
      AND (branch_id IS NULL OR public.auth_has_branch_access(organization_id, branch_id))
    )
  );

DROP POLICY IF EXISTS shift_templates_manage ON public.shift_templates;
CREATE POLICY shift_templates_manage ON public.shift_templates
  FOR ALL TO authenticated
  USING (public.auth_has_org_permission(organization_id, 'shifts:manage'))
  WITH CHECK (public.auth_has_org_permission(organization_id, 'shifts:manage'));

-- shift_assignments
DROP POLICY IF EXISTS shift_assignments_select ON public.shift_assignments;
CREATE POLICY shift_assignments_select ON public.shift_assignments
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR public.auth_is_employee_self(employee_id)
    OR (
      public.auth_is_org_member(organization_id)
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  );

DROP POLICY IF EXISTS shift_assignments_manage ON public.shift_assignments;
CREATE POLICY shift_assignments_manage ON public.shift_assignments
  FOR ALL TO authenticated
  USING (
    public.auth_has_org_permission(organization_id, 'shifts:manage')
    AND public.auth_has_branch_access(organization_id, branch_id)
  )
  WITH CHECK (
    public.auth_has_org_permission(organization_id, 'shifts:manage')
    AND public.auth_has_branch_access(organization_id, branch_id)
  );

-- attendance_records
DROP POLICY IF EXISTS attendance_select ON public.attendance_records;
CREATE POLICY attendance_select ON public.attendance_records
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR public.auth_is_employee_self(employee_id)
    OR (
      public.auth_has_org_permission(organization_id, 'attendance:read')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  );

DROP POLICY IF EXISTS attendance_self_insert ON public.attendance_records;
CREATE POLICY attendance_self_insert ON public.attendance_records
  FOR INSERT TO authenticated
  WITH CHECK (
    (public.auth_is_employee_self(employee_id) AND public.auth_has_branch_access(organization_id, branch_id))
    OR (
      public.auth_has_org_permission(organization_id, 'attendance:manage')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  );

DROP POLICY IF EXISTS attendance_self_or_admin_update ON public.attendance_records;
CREATE POLICY attendance_self_or_admin_update ON public.attendance_records
  FOR UPDATE TO authenticated
  USING (
    public.auth_is_employee_self(employee_id)
    OR (
      public.auth_has_org_permission(organization_id, 'attendance:manage')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  )
  WITH CHECK (
    public.auth_is_employee_self(employee_id)
    OR (
      public.auth_has_org_permission(organization_id, 'attendance:manage')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  );

-- leave_types
DROP POLICY IF EXISTS leave_types_select ON public.leave_types;
CREATE POLICY leave_types_select ON public.leave_types
  FOR SELECT TO authenticated
  USING (public.auth_is_super_admin() OR public.auth_is_org_member(organization_id));

DROP POLICY IF EXISTS leave_types_manage ON public.leave_types;
CREATE POLICY leave_types_manage ON public.leave_types
  FOR ALL TO authenticated
  USING (public.auth_has_org_permission(organization_id, 'leave:approve'))
  WITH CHECK (public.auth_has_org_permission(organization_id, 'leave:approve'));

-- leave_balances
DROP POLICY IF EXISTS leave_balances_select ON public.leave_balances;
CREATE POLICY leave_balances_select ON public.leave_balances
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR public.auth_is_employee_self(employee_id)
    OR public.auth_has_org_permission(organization_id, 'leave:read')
  );

DROP POLICY IF EXISTS leave_balances_manage ON public.leave_balances;
CREATE POLICY leave_balances_manage ON public.leave_balances
  FOR ALL TO authenticated
  USING (public.auth_has_org_permission(organization_id, 'leave:approve'))
  WITH CHECK (public.auth_has_org_permission(organization_id, 'leave:approve'));

-- leave_requests
DROP POLICY IF EXISTS leave_requests_select ON public.leave_requests;
CREATE POLICY leave_requests_select ON public.leave_requests
  FOR SELECT TO authenticated
  USING (
    public.auth_is_super_admin()
    OR public.auth_is_employee_self(employee_id)
    OR (
      public.auth_has_org_permission(organization_id, 'leave:read')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  );

DROP POLICY IF EXISTS leave_requests_insert ON public.leave_requests;
CREATE POLICY leave_requests_insert ON public.leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    (public.auth_is_employee_self(employee_id) AND public.auth_has_branch_access(organization_id, branch_id))
    OR (
      public.auth_has_org_permission(organization_id, 'leave:approve')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  );

DROP POLICY IF EXISTS leave_requests_update ON public.leave_requests;
CREATE POLICY leave_requests_update ON public.leave_requests
  FOR UPDATE TO authenticated
  USING (
    (public.auth_is_employee_self(employee_id) AND status = 'pending')
    OR (
      public.auth_has_org_permission(organization_id, 'leave:approve')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  )
  WITH CHECK (
    public.auth_is_employee_self(employee_id)
    OR (
      public.auth_has_org_permission(organization_id, 'leave:approve')
      AND public.auth_has_branch_access(organization_id, branch_id)
    )
  );

-- -----------------------------------------------------------------------------
-- 8. Storage RLS for employee-documents bucket
-- -----------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'objects') THEN
    DROP POLICY IF EXISTS "Tenant write employee-documents" ON storage.objects;
    CREATE POLICY "Tenant write employee-documents" ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'employee-documents'
        AND public.auth_has_org_permission((split_part(name, '/', 1))::uuid, 'employees:manage')
      );

    DROP POLICY IF EXISTS "Tenant delete employee-documents" ON storage.objects;
    CREATE POLICY "Tenant delete employee-documents" ON storage.objects
      FOR DELETE TO authenticated
      USING (
        bucket_id = 'employee-documents'
        AND public.auth_has_org_permission((split_part(name, '/', 1))::uuid, 'employees:manage')
      );
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Skipping employee-documents storage policies: %', SQLERRM;
END;
$$;
