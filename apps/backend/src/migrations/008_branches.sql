-- FINPA Enterprise M2: Multi-Branch
-- Run on finpa_business_staging and finpa_business_prod

CREATE TABLE IF NOT EXISTS branches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    location TEXT,
    phone TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS branches_business_name_idx
  ON branches (business_id, lower(name));

CREATE INDEX IF NOT EXISTS branches_business_idx
  ON branches (business_id);

-- Default branch for existing businesses (so records keep a branch anchor)
INSERT INTO branches (business_id, name, location, is_active, created_by)
SELECT id, 'Main Branch', NULL, TRUE, owner_user_id
FROM business_profiles b
WHERE NOT EXISTS (SELECT 1 FROM branches br WHERE br.business_id = b.id)
ON CONFLICT DO NOTHING;

-- Add branch scoping to transactions (nullable: NULL = unassigned/legacy)
ALTER TABLE sale_transactions ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id) ON DELETE SET NULL;
ALTER TABLE expense_transactions ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id) ON DELETE SET NULL;
ALTER TABLE business_staff ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS sale_transactions_branch_idx ON sale_transactions (branch_id);
CREATE INDEX IF NOT EXISTS expense_transactions_branch_idx ON expense_transactions (branch_id);
CREATE INDEX IF NOT EXISTS business_staff_branch_idx ON business_staff (branch_id);

-- Backfill legacy transactions to the default branch so per-branch reports include them
UPDATE sale_transactions st
SET branch_id = (
    SELECT br.id FROM branches br
    WHERE br.business_id = st.business_id
    ORDER BY br.created_at ASC LIMIT 1
)
WHERE st.branch_id IS NULL;

UPDATE expense_transactions et
SET branch_id = (
    SELECT br.id FROM branches br
    WHERE br.business_id = et.business_id
    ORDER BY br.created_at ASC LIMIT 1
)
WHERE et.branch_id IS NULL;

-- Inventory is per-branch: unique per (business, branch, name)
DROP INDEX IF EXISTS inventory_items_business_name_idx;
CREATE UNIQUE INDEX IF NOT EXISTS inventory_items_business_branch_name_idx
  ON inventory_items (business_id, COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'), lower(name));

-- Stock transfer between branches: deduct from source, add/create at destination, log movement.
CREATE OR REPLACE FUNCTION transfer_stock(
  p_business_id UUID,
  p_item_id UUID,
  p_quantity NUMERIC,
  p_branch_from UUID,
  p_branch_to UUID,
  p_notes TEXT,
  p_created_by UUID
) RETURNS TABLE (item_id UUID, branch_from_qty NUMERIC, branch_to_qty NUMERIC) AS $$
DECLARE
  v_item inventory_items%ROWTYPE;
  v_dest_id UUID;
  v_dest_qty NUMERIC;
BEGIN
  SELECT * INTO v_item FROM inventory_items
  WHERE id = p_item_id AND business_id = p_business_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ITEM_NOT_FOUND';
  END IF;
  IF p_branch_from IS NULL OR p_branch_to IS NULL OR p_branch_from = p_branch_to THEN
    RAISE EXCEPTION 'INVALID_BRANCHES';
  END IF;
  IF p_quantity <= 0 OR v_item.current_stock < p_quantity THEN
    RAISE EXCEPTION 'INSUFFICIENT_STOCK';
  END IF;

  -- Deduct from source item
  UPDATE inventory_items
    SET current_stock = current_stock - p_quantity, updated_at = now()
    WHERE id = p_item_id;

  -- Add/create destination item (clone name/category/unit/prices, reorder from source)
  SELECT id INTO v_dest_id FROM inventory_items
  WHERE business_id = p_business_id
    AND COALESCE(branch_id, '00000000-0000-0000-0000-000000000000') = COALESCE(p_branch_to, '00000000-0000-0000-0000-000000000000')
    AND lower(name) = lower(v_item.name)
  LIMIT 1;

  IF v_dest_id IS NULL THEN
    INSERT INTO inventory_items (
      business_id, name, category, unit, cost_price, selling_price,
      reorder_level, current_stock, branch_id, created_by
    ) VALUES (
      p_business_id, v_item.name, v_item.category, v_item.unit,
      v_item.cost_price, v_item.selling_price, v_item.reorder_level,
      p_quantity, p_branch_to, p_created_by
    ) RETURNING id INTO v_dest_id;
    v_dest_qty := p_quantity;
  ELSE
    UPDATE inventory_items
      SET current_stock = current_stock + p_quantity, updated_at = now()
      WHERE id = v_dest_id
      RETURNING current_stock INTO v_dest_qty;
  END IF;

  INSERT INTO stock_movements (
    business_id, item_id, movement_type, quantity, unit_cost,
    reference_type, reference_id, branch_from, branch_to, notes, created_by
  ) VALUES (
    p_business_id, p_item_id, 'transfer', p_quantity, v_item.cost_price,
    'transfer', v_dest_id::text, p_branch_from, p_branch_to, p_notes, p_created_by
  );

  RETURN QUERY SELECT v_dest_id, v_item.current_stock - p_quantity, v_dest_qty;
END;
$$ LANGUAGE plpgsql;
