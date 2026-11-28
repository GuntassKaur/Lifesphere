-- =============================================================================
-- LifeSphere — Private 'documents' Bucket & Per-User Ownership RLS Policies
-- =============================================================================
-- 1. Configures the 'documents' bucket as PRIVATE (public = false).
-- 2. Defines public.lifesphere_storage_user_id() to resolve the authenticated
--    user's UUID from either Supabase Auth (auth.uid()) or a verified HS256
--    LifeSphere JWT passed in the 'x-lifesphere-token' request header.
-- 3. Enforces per-user folder isolation ((storage.foldername(name))[1] = uid)
--    across SELECT, INSERT, UPDATE, and DELETE on storage.objects.
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'documents',
    'documents',
    false,
    10485760,
    ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];

CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS app_private.config (
    key text PRIMARY KEY,
    value text NOT NULL
);
REVOKE ALL ON TABLE app_private.config FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.lifesphere_storage_user_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_uid uuid;
    v_headers_raw text;
    v_token text;
    v_parts text[];
    v_signing_input text;
    v_secret text;
    v_expected_sig text;
    v_payload_b64 text;
    v_rem int;
    v_payload_json jsonb;
    v_exp numeric;
    v_sub text;
BEGIN
    -- 1. Check standard Supabase Auth JWT sub claim first
    BEGIN
        v_uid := auth.uid();
        IF v_uid IS NOT NULL THEN
            RETURN v_uid;
        END IF;
    EXCEPTION WHEN OTHERS THEN
        v_uid := NULL;
    END;

    -- 2. Otherwise inspect x-lifesphere-token header forwarded by storage-api
    v_headers_raw := current_setting('request.headers', true);
    IF v_headers_raw IS NULL OR v_headers_raw = '' THEN
        RETURN NULL;
    END IF;

    BEGIN
        v_token := v_headers_raw::jsonb ->> 'x-lifesphere-token';
    EXCEPTION WHEN OTHERS THEN
        RETURN NULL;
    END;

    IF v_token IS NULL OR v_token = '' THEN
        RETURN NULL;
    END IF;

    IF lower(left(v_token, 7)) = 'bearer ' THEN
        v_token := substr(v_token, 8);
    END IF;

    v_parts := string_to_array(v_token, '.');
    IF array_length(v_parts, 1) IS DISTINCT FROM 3 THEN
        RETURN NULL;
    END IF;

    SELECT value INTO v_secret FROM app_private.config WHERE key = 'jwt_secret';
    IF v_secret IS NULL OR v_secret = '' THEN
        RETURN NULL;
    END IF;

    v_signing_input := v_parts[1] || '.' || v_parts[2];
    v_expected_sig := rtrim(
        translate(
            replace(encode(extensions.hmac(v_signing_input::bytea, v_secret::bytea, 'sha256'), 'base64'), E'\n', ''),
            '+/',
            '-_'
        ),
        '='
    );

    IF v_expected_sig IS DISTINCT FROM v_parts[3] THEN
        RETURN NULL;
    END IF;

    v_payload_b64 := translate(v_parts[2], '-_', '+/');
    v_rem := length(v_payload_b64) % 4;
    IF v_rem = 2 THEN
        v_payload_b64 := v_payload_b64 || '==';
    ELSIF v_rem = 3 THEN
        v_payload_b64 := v_payload_b64 || '=';
    ELSIF v_rem = 1 THEN
        RETURN NULL;
    END IF;

    BEGIN
        v_payload_json := convert_from(decode(v_payload_b64, 'base64'), 'UTF8')::jsonb;
        v_exp := (v_payload_json ->> 'exp')::numeric;
        IF v_exp IS NULL OR v_exp <= extract(epoch FROM now()) THEN
            RETURN NULL;
        END IF;
        v_sub := v_payload_json ->> 'sub';
        IF v_sub IS NULL OR v_sub = '' THEN
            RETURN NULL;
        END IF;
        RETURN v_sub::uuid;
    EXCEPTION WHEN OTHERS THEN
        RETURN NULL;
    END;
END;
$$;

GRANT EXECUTE ON FUNCTION public.lifesphere_storage_user_id() TO anon, authenticated, service_role, postgres;

DROP POLICY IF EXISTS "documents_bucket_select" ON storage.buckets;
DROP POLICY IF EXISTS "documents_objects_select_own" ON storage.objects;
DROP POLICY IF EXISTS "documents_objects_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "documents_objects_update_own" ON storage.objects;
DROP POLICY IF EXISTS "documents_objects_delete_own" ON storage.objects;

CREATE POLICY "documents_bucket_select"
ON storage.buckets
FOR SELECT
TO anon, authenticated
USING (id = 'documents');

CREATE POLICY "documents_objects_select_own"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
    bucket_id = 'documents'
    AND public.lifesphere_storage_user_id() IS NOT NULL
    AND (storage.foldername(name))[1] = public.lifesphere_storage_user_id()::text
);

CREATE POLICY "documents_objects_insert_own"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (
    bucket_id = 'documents'
    AND public.lifesphere_storage_user_id() IS NOT NULL
    AND (storage.foldername(name))[1] = public.lifesphere_storage_user_id()::text
);

CREATE POLICY "documents_objects_update_own"
ON storage.objects
FOR UPDATE
TO anon, authenticated
USING (
    bucket_id = 'documents'
    AND public.lifesphere_storage_user_id() IS NOT NULL
    AND (storage.foldername(name))[1] = public.lifesphere_storage_user_id()::text
)
WITH CHECK (
    bucket_id = 'documents'
    AND public.lifesphere_storage_user_id() IS NOT NULL
    AND (storage.foldername(name))[1] = public.lifesphere_storage_user_id()::text
);

CREATE POLICY "documents_objects_delete_own"
ON storage.objects
FOR DELETE
TO anon, authenticated
USING (
    bucket_id = 'documents'
    AND public.lifesphere_storage_user_id() IS NOT NULL
    AND (storage.foldername(name))[1] = public.lifesphere_storage_user_id()::text
);

