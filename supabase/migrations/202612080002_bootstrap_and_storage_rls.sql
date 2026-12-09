-- =============================================================================
-- Gym HRMS — Phase 1 Atomic Organization Bootstrap & Storage RLS Policies
-- =============================================================================

-- Storage RLS: all tenant files must be stored under `<organization_id>/...`
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'objects') THEN
    DROP POLICY IF EXISTS "Tenant read org-assets" ON storage.objects;
    CREATE POLICY "Tenant read org-assets" ON storage.objects
      FOR SELECT TO authenticated
      USING (
        bucket_id IN ('org-assets', 'employee-documents')
        AND (
          public.auth_is_super_admin()
          OR public.auth_is_org_member((split_part(name, '/', 1))::uuid)
        )
      );

    DROP POLICY IF EXISTS "Tenant write org-assets" ON storage.objects;
    CREATE POLICY "Tenant write org-assets" ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'org-assets'
        AND public.auth_has_org_permission((split_part(name, '/', 1))::uuid, 'org:update')
      );

    DROP POLICY IF EXISTS "User avatar access" ON storage.objects;
    CREATE POLICY "User avatar access" ON storage.objects
      FOR ALL TO authenticated
      USING (
        bucket_id = 'avatars'
        AND (split_part(name, '/', 1) = auth.uid()::text OR public.auth_is_super_admin())
      )
      WITH CHECK (
        bucket_id = 'avatars'
        AND (split_part(name, '/', 1) = auth.uid()::text OR public.auth_is_super_admin())
      );
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Skipping storage.objects policies: %', SQLERRM;
END;
$$;

-- Atomic organization onboarding function (invoked by verified server-side action)
CREATE OR REPLACE FUNCTION public.bootstrap_organization(
  p_user_id uuid,
  p_org_name text,
  p_org_slug text,
  p_industry text,
  p_timezone text DEFAULT 'UTC',
  p_currency text DEFAULT 'USD',
  p_hq_name text DEFAULT 'Headquarters',
  p_hq_code text DEFAULT 'HQ',
  p_hq_city text DEFAULT NULL,
  p_hq_country text DEFAULT 'US',
  p_modules jsonb DEFAULT '[]'::jsonb
)
RETURNS TABLE (
  organization_id uuid,
  branch_id uuid,
  member_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_org_id uuid;
  v_branch_id uuid;
  v_owner_role_id uuid;
  v_member_id uuid;
  v_mod jsonb;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  -- Locate global org_owner system role
  SELECT r.id INTO v_owner_role_id
  FROM public.roles r
  WHERE r.organization_id IS NULL AND r.slug = 'org_owner'
  LIMIT 1;

  IF v_owner_role_id IS NULL THEN
    RAISE EXCEPTION 'System role org_owner is not seeded';
  END IF;

  INSERT INTO public.organizations (
    name, slug, industry, timezone, currency, created_by
  )
  VALUES (
    trim(p_org_name), lower(trim(p_org_slug)), p_industry, COALESCE(NULLIF(trim(p_timezone), ''), 'UTC'), COALESCE(NULLIF(trim(p_currency), ''), 'USD'), p_user_id
  )
  RETURNING id INTO v_org_id;

  INSERT INTO public.branches (
    organization_id, name, code, is_headquarters, city, country, timezone, status
  )
  VALUES (
    v_org_id,
    COALESCE(NULLIF(trim(p_hq_name), ''), 'Headquarters'),
    upper(COALESCE(NULLIF(trim(p_hq_code), ''), 'HQ')),
    true,
    NULLIF(trim(p_hq_city), ''),
    COALESCE(NULLIF(trim(p_hq_country), ''), 'US'),
    COALESCE(NULLIF(trim(p_timezone), ''), 'UTC'),
    'active'
  )
  RETURNING id INTO v_branch_id;

  INSERT INTO public.organization_members (
    organization_id, user_id, role_id, primary_branch_id, all_branches, status, joined_at
  )
  VALUES (
    v_org_id, p_user_id, v_owner_role_id, v_branch_id, true, 'active', now()
  )
  RETURNING id INTO v_member_id;

  -- Persist configurable modules
  IF jsonb_typeof(p_modules) = 'array' THEN
    FOR v_mod IN SELECT * FROM jsonb_array_elements(p_modules)
    LOOP
      INSERT INTO public.organization_modules (organization_id, module_key, enabled)
      VALUES (
        v_org_id,
        v_mod ->> 'module_key',
        COALESCE((v_mod ->> 'enabled')::boolean, true)
      )
      ON CONFLICT ON CONSTRAINT uq_org_modules_org_key DO UPDATE
        SET enabled = EXCLUDED.enabled;
    END LOOP;
  END IF;

  -- Update user's default org & branch if not already set
  UPDATE public.user_profiles
  SET
    default_organization_id = COALESCE(default_organization_id, v_org_id),
    default_branch_id = COALESCE(default_branch_id, v_branch_id)
  WHERE id = p_user_id;

  INSERT INTO public.audit_logs (
    organization_id, branch_id, actor_user_id, action, entity_type, entity_id, metadata
  )
  VALUES (
    v_org_id,
    v_branch_id,
    p_user_id,
    'organization.created',
    'organization',
    v_org_id::text,
    jsonb_build_object(
      'industry', p_industry,
      'slug', lower(trim(p_org_slug)),
      'hq_code', upper(COALESCE(NULLIF(trim(p_hq_code), ''), 'HQ'))
    )
  );

  RETURN QUERY SELECT v_org_id, v_branch_id, v_member_id;
END;
$$;
