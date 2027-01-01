-- ============================================================================
-- EaseFinds.pk — Migration 008: Per-Product Delivery Charges & Spotlight Prep
-- 100% safe, additive & non-destructive.
-- - Adds `free_delivery` and `delivery_fee_pkr` to public.products
--   (defaults to free_delivery = true, delivery_fee_pkr = 0 so existing
--    products behave identically until updated in Admin Products).
-- - Adds nullable `subtotal_pkr` and defaulted `delivery_fee_pkr` to
--   public.orders (does NOT alter, overwrite, or delete ANY historical rows).
-- - Adds `place_cod_order_item_v3` (9-arg, distinct name to avoid PostgREST
--   overload ambiguity) that computes delivery charges strictly server-side
--   from public.products and supports `p_apply_delivery_fee` so multi-item
--   carts never double-charge delivery.
-- - Leaves existing place_cod_order, place_cod_order_item, and
--   place_cod_order_item_v2 intact.
-- ============================================================================

-- 1. Add per-product delivery columns (safe for existing rows)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS free_delivery boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS delivery_fee_pkr integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'products_delivery_fee_pkr_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_delivery_fee_pkr_check
      CHECK (delivery_fee_pkr >= 0);
  END IF;
END
$$;

-- 2. Add order delivery snapshot columns (historical orders remain untouched)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS subtotal_pkr integer,
  ADD COLUMN IF NOT EXISTS delivery_fee_pkr integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'orders_delivery_fee_pkr_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_delivery_fee_pkr_check
      CHECK (delivery_fee_pkr >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'orders_subtotal_pkr_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_subtotal_pkr_check
      CHECK (subtotal_pkr IS NULL OR subtotal_pkr >= 0);
  END IF;
END
$$;

-- 3. New v3 RPC with server-side delivery fee calculation & snapshot
CREATE OR REPLACE FUNCTION public.place_cod_order_item_v3(
  p_customer_name text,
  p_customer_phone text,
  p_city text,
  p_delivery_address text,
  p_product_id uuid DEFAULT NULL,
  p_product_slug text DEFAULT NULL,
  p_offer_id text DEFAULT 'single',
  p_quantity integer DEFAULT 1,
  p_apply_delivery_fee boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_slug text := trim(coalesce(p_product_slug, ''));
  v_name text := trim(coalesce(p_customer_name, ''));
  v_phone text := trim(coalesce(p_customer_phone, ''));
  v_normalized_phone text := regexp_replace(trim(coalesce(p_customer_phone, '')), '[\s-]+', '', 'g');
  v_city text := trim(coalesce(p_city, ''));
  v_address text := trim(coalesce(p_delivery_address, ''));
  v_offer_id text := trim(coalesce(p_offer_id, 'single'));
  v_qty integer := coalesce(p_quantity, 1);
  v_offer_label text;
  v_pieces integer;
  v_unit_price integer;
  v_subtotal_pkr integer;
  v_delivery_fee_pkr integer := 0;
  v_total_pkr integer;
  v_order_number text;
  v_created_at timestamptz;
  v_line_items jsonb;
  v_attempt integer := 0;
BEGIN
  IF char_length(v_name) < 2 OR char_length(v_name) > 120 THEN
    RAISE EXCEPTION 'Please enter a valid full name.';
  END IF;

  IF v_normalized_phone !~ '^(\+92|0)?3[0-9]{9}$' THEN
    RAISE EXCEPTION 'Please enter a valid Pakistani mobile number (e.g. 03001234567).';
  END IF;

  IF char_length(v_city) < 2 OR char_length(v_city) > 80 THEN
    RAISE EXCEPTION 'Please enter your delivery city.';
  END IF;

  IF char_length(v_address) < 8 OR char_length(v_address) > 500 THEN
    RAISE EXCEPTION 'Please enter your complete delivery address.';
  END IF;

  IF v_qty < 1 OR v_qty > 20 THEN
    RAISE EXCEPTION 'Quantity must be between 1 and 20.';
  END IF;

  IF p_product_id IS NULL AND v_slug = '' THEN
    RAISE EXCEPTION 'Selected product could not be identified. Please refresh and try again.';
  END IF;

  IF p_product_id IS NOT NULL THEN
    SELECT * INTO v_product
    FROM public.products
    WHERE id = p_product_id
      AND is_active = true
      AND coalesce(in_stock, true) = true
    LIMIT 1;
  END IF;

  IF NOT FOUND AND v_slug <> '' THEN
    SELECT * INTO v_product
    FROM public.products
    WHERE slug = v_slug
      AND is_active = true
      AND coalesce(in_stock, true) = true
    LIMIT 1;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected product is currently unavailable or out of stock.';
  END IF;

  IF v_offer_id = 'bundle-2' THEN
    v_offer_label := public.resolve_product_offer_label(v_product.offers, 'bundle-2', '2 Pieces');
    v_pieces := 2;
    v_unit_price := v_product.price_bundle_pkr;
  ELSIF v_offer_id = 'single' THEN
    v_offer_label := public.resolve_product_offer_label(v_product.offers, 'single', '1 Piece');
    v_pieces := 1;
    v_unit_price := v_product.price_single_pkr;
  ELSE
    RAISE EXCEPTION 'Selected product offer is invalid.';
  END IF;

  v_subtotal_pkr := v_unit_price * v_qty;

  IF coalesce(p_apply_delivery_fee, true)
     AND coalesce(v_product.free_delivery, true) = false THEN
    v_delivery_fee_pkr := GREATEST(0, coalesce(v_product.delivery_fee_pkr, 0));
  ELSE
    v_delivery_fee_pkr := 0;
  END IF;

  v_total_pkr := v_subtotal_pkr + v_delivery_fee_pkr;

  v_line_items := jsonb_build_array(
    jsonb_build_object(
      'product_id', v_product.id,
      'product_slug', v_product.slug,
      'product_title', v_product.title,
      'offer_id', v_offer_id,
      'offer_label', v_offer_label,
      'pieces_per_offer', v_pieces,
      'quantity', v_qty,
      'total_pieces', v_pieces * v_qty,
      'unit_price_pkr', v_unit_price,
      'line_total_pkr', v_subtotal_pkr
    )
  );

  LOOP
    v_attempt := v_attempt + 1;
    v_order_number := 'EF-' || to_char(now() AT TIME ZONE 'UTC', 'YYMMDD') || '-' || (1000 + floor(random() * 9000))::int::text;
    BEGIN
      INSERT INTO public.orders (
        order_number,
        product_id,
        product_slug,
        product_title,
        offer_id,
        offer_label,
        pieces_per_offer,
        quantity,
        total_pieces,
        unit_price_pkr,
        subtotal_pkr,
        delivery_fee_pkr,
        total_pkr,
        line_items,
        customer_name,
        customer_phone,
        city,
        delivery_address,
        payment_method,
        status
      ) VALUES (
        v_order_number,
        v_product.id,
        v_product.slug,
        v_product.title,
        v_offer_id,
        v_offer_label,
        v_pieces,
        v_qty,
        v_pieces * v_qty,
        v_unit_price,
        v_subtotal_pkr,
        v_delivery_fee_pkr,
        v_total_pkr,
        v_line_items,
        v_name,
        v_phone,
        v_city,
        v_address,
        'cash_on_delivery',
        'New'
      )
      RETURNING created_at INTO v_created_at;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt >= 5 THEN
        RAISE EXCEPTION 'Could not generate a unique order number. Please try again.';
      END IF;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'order_number', v_order_number,
    'product_id', v_product.id,
    'product_slug', v_product.slug,
    'product_title', v_product.title,
    'offer_id', v_offer_id,
    'offer_label', v_offer_label,
    'total_pieces', v_pieces * v_qty,
    'subtotal_pkr', v_subtotal_pkr,
    'delivery_fee_pkr', v_delivery_fee_pkr,
    'total_pkr', v_total_pkr,
    'line_items', v_line_items,
    'created_at', v_created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_cod_order_item_v3(text, text, text, text, uuid, text, text, integer, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_cod_order_item_v3(text, text, text, text, uuid, text, text, integer, boolean) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
