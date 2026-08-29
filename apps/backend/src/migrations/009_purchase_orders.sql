-- FINPA Enterprise M4: Purchase Orders & Suppliers
-- Run on finpa_business_staging and finpa_business_prod

CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    address TEXT,
    payment_terms TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS suppliers_business_name_idx
  ON suppliers (business_id, lower(name));

CREATE INDEX IF NOT EXISTS suppliers_business_idx
  ON suppliers (business_id);

CREATE TABLE IF NOT EXISTS purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    po_number TEXT NOT NULL,
    supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partial', 'delivered')),
    total_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    ordered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expected_delivery DATE,
    delivered_at TIMESTAMPTZ,
    notes TEXT,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS purchase_orders_business_po_idx
  ON purchase_orders (business_id, po_number);

CREATE INDEX IF NOT EXISTS purchase_orders_business_status_idx
  ON purchase_orders (business_id, status);

CREATE TABLE IF NOT EXISTS po_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    item_id UUID REFERENCES inventory_items(id) ON DELETE SET NULL,
    item_name TEXT NOT NULL,
    quantity_ordered NUMERIC(14,2) NOT NULL,
    quantity_received NUMERIC(14,2) NOT NULL DEFAULT 0,
    unit_price NUMERIC(14,2) NOT NULL DEFAULT 0,
    branch_id UUID REFERENCES branches(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS po_items_po_idx ON po_items (po_id);

-- Sequence for PO numbers (per business)
CREATE SEQUENCE IF NOT EXISTS po_number_seq START 1000;

-- Helper: receive a PO line into inventory (creates/matches item, adds stock,
-- marks the line received, updates PO totals/status).
CREATE OR REPLACE FUNCTION receive_po_line(
  p_business_id UUID,
  p_po_id UUID,
  p_po_item_id UUID,
  p_quantity NUMERIC,
  p_created_by UUID
) RETURNS TABLE (po_status TEXT, line_qty_received NUMERIC, item_stock NUMERIC) AS $$
DECLARE
  v_po purchase_orders%ROWTYPE;
  v_line po_items%ROWTYPE;
  v_item inventory_items%ROWTYPE;
  v_dest_id UUID;
  v_stock NUMERIC;
BEGIN
  SELECT * INTO v_po FROM purchase_orders
  WHERE id = p_po_id AND business_id = p_business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PO_NOT_FOUND'; END IF;

  SELECT * INTO v_line FROM po_items
  WHERE id = p_po_item_id AND po_id = p_po_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PO_ITEM_NOT_FOUND'; END IF;

  IF p_quantity <= 0 THEN RAISE EXCEPTION 'INVALID_QUANTITY'; END IF;
  IF v_line.quantity_received + p_quantity > v_line.quantity_ordered THEN
    RAISE EXCEPTION 'OVER_RECEIVE';
  END IF;

  -- Find or create the inventory item (in the line's branch or default)
  SELECT id INTO v_dest_id FROM inventory_items
  WHERE business_id = p_business_id
    AND lower(name) = lower(v_line.item_name)
    AND COALESCE(branch_id, '00000000-0000-0000-0000-000000000000'::uuid) =
        COALESCE(v_line.branch_id, '00000000-0000-0000-0000-000000000000'::uuid)
  LIMIT 1;

  IF v_dest_id IS NULL THEN
    INSERT INTO inventory_items (
      business_id, name, category, unit, cost_price, selling_price,
      reorder_level, current_stock, branch_id, created_by
    ) VALUES (
      p_business_id, v_line.item_name, 'General', 'piece',
      v_line.unit_price, v_line.unit_price, 0, p_quantity,
      v_line.branch_id, p_created_by
    ) RETURNING id INTO v_dest_id;
    v_stock := p_quantity;
  ELSE
    UPDATE inventory_items
      SET current_stock = current_stock + p_quantity, updated_at = now()
      WHERE id = v_dest_id
      RETURNING current_stock INTO v_stock;
  END IF;

  -- Record stock movement with PO reference
  INSERT INTO stock_movements (
    business_id, item_id, movement_type, quantity, unit_cost,
    reference_type, reference_id, notes, created_by
  ) VALUES (
    p_business_id, v_dest_id, 'receive', p_quantity, v_line.unit_price,
    'po', p_po_id::text, 'PO receive: ' || v_po.po_number, p_created_by
  );

  -- Mark the line received
  UPDATE po_items
    SET quantity_received = quantity_received + p_quantity
    WHERE id = p_po_item_id;

  -- Update PO status
  SELECT
    CASE
      WHEN count(*) FILTER (WHERE quantity_received >= quantity_ordered) = count(*)
        THEN 'delivered'
      WHEN count(*) FILTER (WHERE quantity_received > 0) > 0
        THEN 'partial'
      ELSE 'pending'
    END INTO v_po.status
  FROM po_items WHERE po_id = p_po_id;

  UPDATE purchase_orders
    SET status = v_po.status,
        delivered_at = CASE WHEN v_po.status = 'delivered' THEN now() ELSE delivered_at END,
        total_amount = (SELECT COALESCE(sum(quantity_ordered * unit_price), 0) FROM po_items WHERE po_id = p_po_id),
        updated_at = now()
    WHERE id = p_po_id;

  RETURN QUERY SELECT v_po.status, v_line.quantity_received + p_quantity, v_stock;
END;
$$ LANGUAGE plpgsql;
