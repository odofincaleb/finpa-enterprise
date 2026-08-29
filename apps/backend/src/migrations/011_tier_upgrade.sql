-- FINPA Enterprise M6: Tier upgrade path
-- Run on finpa_business_staging and finpa_business_prod

-- Profiles get an explicit tier: 'business' (default) or 'enterprise'.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'business'
  CHECK (tier IN ('business', 'enterprise'));

-- Activation PINs carry the tier they unlock, so redemption sets the profile tier.
ALTER TABLE activation_pins ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'business'
  CHECK (tier IN ('business', 'enterprise'));

-- Redemption: set profile tier from the PIN's tier (upgrade path for PIN purchases).
CREATE OR REPLACE FUNCTION redeem_activation_pin(
  p_code TEXT,
  p_user_id UUID,
  p_allow_demo BOOLEAN DEFAULT FALSE
)
RETURNS profiles
LANGUAGE plpgsql
AS $$
DECLARE
  v_pin activation_pins%ROWTYPE;
  v_profile profiles%ROWTYPE;
  v_base TIMESTAMPTZ;
  v_expires TIMESTAMPTZ;
  v_normalized TEXT;
  v_is_demo BOOLEAN;
  v_updated INT;
BEGIN
  v_normalized := upper(trim(p_code));
  v_is_demo := v_normalized LIKE 'BUS-DEMO-%' OR v_normalized LIKE 'FINPA-DEMO-%';

  IF v_is_demo AND NOT p_allow_demo THEN
    RAISE EXCEPTION 'PIN_INVALID' USING ERRCODE = 'P0001';
  END IF;

  IF NOT v_is_demo AND NOT (
    v_normalized ~ '^(BUS|ENT)-[A-Z2-9]{4}-[A-Z2-9]{4}$'
    OR v_normalized ~ '^FINPA-[A-Z2-9]{4}-[A-Z2-9]{4}$'
  ) THEN
    RAISE EXCEPTION 'PIN_INVALID' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_pin
  FROM activation_pins
  WHERE code = v_normalized
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PIN_INVALID' USING ERRCODE = 'P0001';
  END IF;

  IF v_pin.redeemed_by IS NOT NULL AND NOT v_is_demo THEN
    RAISE EXCEPTION 'PIN_INVALID' USING ERRCODE = 'P0001';
  END IF;

  IF v_pin.expires_at IS NOT NULL AND v_pin.expires_at < now() THEN
    RAISE EXCEPTION 'PIN_INVALID' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_profile
  FROM profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PIN_INVALID' USING ERRCODE = 'P0001';
  END IF;

  v_base := greatest(now(), coalesce(v_profile.subscription_expires_at, now()));
  v_expires := v_base + make_interval(days => v_pin.duration_days);

  IF NOT v_is_demo THEN
    UPDATE activation_pins
    SET redeemed_by = p_user_id,
        redeemed_at = now()
    WHERE id = v_pin.id
      AND redeemed_by IS NULL;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    IF v_updated = 0 THEN
      RAISE EXCEPTION 'PIN_INVALID' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE profiles
  SET
    subscription_period = v_pin.period,
    subscription_expires_at = v_expires,
    activated_at = coalesce(v_profile.activated_at, now()),
    pin_code = v_normalized,
    tier = v_pin.tier
  WHERE id = p_user_id;

  RETURN v_profile;
END;
$$;

-- Backfill: existing active subscriptions stay 'business' (no accidental upsell).
UPDATE profiles SET tier = 'business' WHERE tier IS NULL OR tier = '';
