-- FINPA Enterprise M5: Invoices
-- Run on finpa_business_staging and finpa_business_prod

CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
    invoice_number TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT,
    customer_phone TEXT,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
    amount_paid NUMERIC(14,2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'paid', 'partial')),
    invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE,
    payment_terms TEXT,
    notes TEXT,
    sale_id UUID REFERENCES sale_transactions(id) ON DELETE SET NULL,
    pdf_url TEXT,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS invoices_business_number_idx
  ON invoices (business_id, invoice_number);

CREATE INDEX IF NOT EXISTS invoices_business_status_idx
  ON invoices (business_id, status);

CREATE INDEX IF NOT EXISTS invoices_business_date_idx
  ON invoices (business_id, invoice_date DESC);

CREATE SEQUENCE IF NOT EXISTS invoice_number_seq START 1000;

-- Helper: build an invoice from a sale record (simple commercial invoice)
CREATE OR REPLACE FUNCTION invoice_from_sale(
  p_business_id UUID,
  p_sale_id UUID,
  p_created_by UUID
) RETURNS invoices AS $$
DECLARE
  v_sale sale_transactions%ROWTYPE;
  v_inv invoices%ROWTYPE;
BEGIN
  SELECT * INTO v_sale FROM sale_transactions WHERE id = p_sale_id AND business_id = p_business_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'SALE_NOT_FOUND'; END IF;

  SELECT * INTO v_inv FROM invoices WHERE sale_id = p_sale_id AND business_id = p_business_id LIMIT 1;
  IF FOUND THEN RETURN v_inv; END IF;

  INSERT INTO invoices (
    business_id, invoice_number, customer_name, customer_email, items,
    total_amount, amount_paid, status, invoice_date, due_date, notes, sale_id, created_by
  ) VALUES (
    p_business_id,
    'INV-' || EXTRACT(YEAR FROM now())::text || '-' || nextval('invoice_number_seq')::text,
    COALESCE(v_sale.customer_name, 'Customer'),
    NULL,
    jsonb_build_array(jsonb_build_object(
      'description', v_sale.item_or_service,
      'quantity', v_sale.quantity,
      'unit_price', v_sale.unit_price,
      'total', v_sale.amount
    )),
    v_sale.amount,
    0,
    'sent',
    CURRENT_DATE,
    CURRENT_DATE + 14,
    NULL,
    v_sale.id,
    p_created_by
  ) RETURNING * INTO v_inv;

  RETURN v_inv;
END;
$$ LANGUAGE plpgsql;
