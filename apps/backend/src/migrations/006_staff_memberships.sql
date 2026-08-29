-- FINPA Business: Staff memberships and invite codes
-- Staff users authenticate with Supabase, then join an owner's business using an invite code.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS business_staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    user_id UUID,
    email TEXT NOT NULL,
    display_name TEXT,
    role TEXT NOT NULL DEFAULT 'cashier' CHECK (role IN ('manager', 'cashier', 'viewer')),
    status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'active', 'revoked')),
    invite_code TEXT NOT NULL UNIQUE,
    invited_by UUID NOT NULL,
    accepted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS business_staff_business_email_idx
  ON business_staff (business_id, lower(email));

CREATE INDEX IF NOT EXISTS business_staff_user_status_idx
  ON business_staff (user_id, status);

CREATE INDEX IF NOT EXISTS business_staff_invite_code_idx
  ON business_staff (invite_code);
