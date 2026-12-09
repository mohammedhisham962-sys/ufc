-- =============================================================================
-- Gym HRMS — Explicit Schema Grants & SECURITY DEFINER Hardening
-- Ensures authenticated & service_role have proper schema/table/sequence grants
-- while keeping anon restricted and locking down privileged RPCs.
-- =============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;

-- Authenticated role relies on Row Level Security policies on every table
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;

-- Harden bootstrap_organization so only server-side service_role can invoke it
REVOKE ALL ON FUNCTION public.bootstrap_organization(
  uuid, text, text, text, text, text, text, text, text, text, jsonb
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.bootstrap_organization(
  uuid, text, text, text, text, text, text, text, text, text, jsonb
) TO service_role;

-- Allow authenticated RLS evaluation to call helper predicates
GRANT EXECUTE ON FUNCTION public.auth_is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_is_org_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_has_org_permission(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_has_branch_access(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.auth_is_employee_self(uuid) TO authenticated;
