-- FINPA Enterprise M1: Inventory Core
-- Run on finpa_business_staging and finpa_business_prod

CREATE TABLE IF NOT EXISTS inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'General',
    unit TEXT NOT NULL DEFAULT 'piece',
    cost_price NUMERIC(14,2) NOT NULL DEFAULT 0,
    selling_price NUMERIC(14,2) NOT NULL DEFAULT 0,
    reorder_level NUMERIC(14,2) NOT NULL DEFAULT 0,
    current_stock NUMERIC(14,2) NOT NULL DEFAULT 0,
    branch_id UUID,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS inventory_items_business_name_idx
  ON inventory_items (business_id, lower(name));

CREATE INDEX IF NOT EXISTS inventory_items_business_idx
  ON inventory_items (business_id);

CREATE TABLE IF NOT EXISTS stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    movement_type TEXT NOT NULL CHECK (movement_type IN ('receive', 'sold', 'adjust', 'transfer')),
    quantity NUMERIC(14,2) NOT NULL,
    unit_cost NUMERIC(14,2),
    reference_type TEXT,
    reference_id TEXT,
    branch_from UUID,
    branch_to UUID,
    notes TEXT,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stock_movements_item_idx
  ON stock_movements (item_id, created_at DESC);

CREATE INDEX IF NOT EXISTS stock_movements_business_idx
  ON stock_movements (business_id, created_at DESC);

-- Helper: register a stock movement and update the item's current_stock atomically
CREATE OR REPLACE FUNCTION apply_stock_movement(
  p_business_id UUID,
  p_item_id UUID,
  p_movement_type TEXT,
  p_quantity NUMERIC,
  p_unit_cost NUMERIC,
  p_reference_type TEXT,
  p_reference_id TEXT,
  p_notes TEXT,
  p_created_by UUID
) RETURNS inventory_items AS $$
DECLARE
  v_item inventory_items%ROWTYPE;
  v_delta NUMERIC;
BEGIN
  SELECT * INTO v_item FROM inventory_items WHERE id = p_item_id AND business_id = p_business_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ITEM_NOT_FOUND';
  END IF;

  v_delta := CASE p_movement_type
    WHEN 'receive' THEN p_quantity
    WHEN 'transfer' THEN 0 -- handled by caller with two movements
    ELSE -p_quantity -- sold / adjust reduces stock
  END;

  UPDATE inventory_items
    SET current_stock = GREATEST(0, current_stock + v_delta),
        updated_at = now()
    WHERE id = p_item_id
    RETURNING * INTO v_item;

  INSERT INTO stock_movements (
    business_id, item_id, movement_type, quantity, unit_cost,
    reference_type, reference_id, notes, created_by
  ) VALUES (
    p_business_id, p_item_id, p_movement_type, p_quantity, p_unit_cost,
    p_reference_type, p_reference_id, p_notes, p_created_by
  );

  RETURN v_item;
END;
$$ LANGUAGE plpgsql;
