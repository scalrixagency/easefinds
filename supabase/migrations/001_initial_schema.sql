-- ============================================================================
-- EaseFinds.pk — Simplified COD Order System Schema & Row Level Security
-- Migration: 001_initial_schema.sql
-- Safe to run on an empty Supabase database via SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Products Table
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  specifications jsonb NOT NULL DEFAULT '[]'::jsonb,
  box_contents jsonb NOT NULL DEFAULT '[]'::jsonb,
  how_to_use jsonb NOT NULL DEFAULT '[]'::jsonb,
  compatibility jsonb NOT NULL DEFAULT '{}'::jsonb,
  images jsonb NOT NULL DEFAULT '[]'::jsonb,
  offers jsonb NOT NULL DEFAULT '[]'::jsonb,
  price_single_pkr integer NOT NULL CHECK (price_single_pkr >= 0),
  price_bundle_pkr integer NOT NULL CHECK (price_bundle_pkr >= 0),
  bundle_savings_pkr integer NOT NULL DEFAULT 0 CHECK (bundle_savings_pkr >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Orders Table (COD Order Receiving)
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_title text NOT NULL,
  offer_id text NOT NULL,
  offer_label text NOT NULL,
  pieces_per_offer integer NOT NULL DEFAULT 1 CHECK (pieces_per_offer >= 1),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  total_pieces integer NOT NULL DEFAULT 1 CHECK (total_pieces >= 1),
  unit_price_pkr integer NOT NULL CHECK (unit_price_pkr >= 0),
  total_pkr integer NOT NULL CHECK (total_pkr >= 0),
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  city text NOT NULL,
  delivery_address text NOT NULL,
  payment_method text NOT NULL DEFAULT 'cash_on_delivery',
  status text NOT NULL DEFAULT 'New' CHECK (
    status IN (
      'New',
      'Confirmed',
      'Dispatched',
      'Delivered',
      'Returned',
      'Cancelled'
    )
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for fast Admin search and filtering
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON public.orders (customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_customer_name ON public.orders (customer_name);
CREATE INDEX IF NOT EXISTS idx_orders_product_id ON public.orders (product_id);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_authorized_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'abdunofficial360@gmail.com';
$$;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Products: public can read active products; only authorized admin can write
DROP POLICY IF EXISTS "products_public_read_active" ON public.products;
CREATE POLICY "products_public_read_active" ON public.products
  FOR SELECT USING (is_active = true OR public.is_authorized_admin());

DROP POLICY IF EXISTS "products_admin_write" ON public.products;
CREATE POLICY "products_admin_write" ON public.products
  FOR ALL USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Orders: customers cannot read/update/delete orders; only authorized admin can access.
-- Customer COD orders are validated and inserted on the server via service_role.
DROP POLICY IF EXISTS "orders_admin_only" ON public.orders;
CREATE POLICY "orders_admin_only" ON public.orders
  FOR ALL USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Ensure Supabase API roles have table privileges (RLS still enforces row rules)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.products TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;

-- Secure COD Order Placement Function (validates inputs and computes price from products)
CREATE OR REPLACE FUNCTION public.place_cod_order(
  p_customer_name text,
  p_customer_phone text,
  p_city text,
  p_delivery_address text,
  p_offer_id text DEFAULT 'single',
  p_quantity integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_product public.products%ROWTYPE;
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
  v_total_pkr integer;
  v_order_number text;
  v_created_at timestamptz;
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

  SELECT * INTO v_product
  FROM public.products
  WHERE is_active = true
  ORDER BY created_at ASC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This product is currently unavailable.';
  END IF;

  IF v_offer_id = 'bundle-2' THEN
    v_offer_label := '2 Pieces';
    v_pieces := 2;
    v_unit_price := v_product.price_bundle_pkr;
  ELSIF v_offer_id = 'single' THEN
    v_offer_label := '1 Piece';
    v_pieces := 1;
    v_unit_price := v_product.price_single_pkr;
  ELSE
    RAISE EXCEPTION 'Selected product offer is invalid.';
  END IF;

  v_total_pkr := v_unit_price * v_qty;

  LOOP
    v_attempt := v_attempt + 1;
    v_order_number := 'EF-' || to_char(now() AT TIME ZONE 'UTC', 'YYMMDD') || '-' || (1000 + floor(random() * 9000))::int::text;
    BEGIN
      INSERT INTO public.orders (
        order_number,
        product_id,
        product_title,
        offer_id,
        offer_label,
        pieces_per_offer,
        quantity,
        total_pieces,
        unit_price_pkr,
        total_pkr,
        customer_name,
        customer_phone,
        city,
        delivery_address,
        payment_method,
        status
      ) VALUES (
        v_order_number,
        v_product.id,
        v_product.title,
        v_offer_id,
        v_offer_label,
        v_pieces,
        v_qty,
        v_pieces * v_qty,
        v_unit_price,
        v_total_pkr,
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
    'total_pkr', v_total_pkr,
    'created_at', v_created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_cod_order(text, text, text, text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_cod_order(text, text, text, text, text, integer) TO anon, authenticated;

-- ============================================================================
-- Seed Existing Product (Automatic Water Dispenser Pump)
-- ============================================================================

INSERT INTO public.products (
  slug,
  title,
  tagline,
  description,
  features,
  specifications,
  box_contents,
  how_to_use,
  compatibility,
  images,
  offers,
  price_single_pkr,
  price_bundle_pkr,
  bundle_savings_pkr,
  is_active
) VALUES (
  'automatic-water-dispenser-pump',
  'Automatic Water Dispenser Pump',
  'Make Drinking Water Easier Every Day!',
  'Make everyday water dispensing easier with this compact automatic rechargeable water bottle pump. Simply attach it to a compatible large water bottle and dispense water conveniently with one-touch operation. Its compact design and rechargeable battery make it a practical everyday household essential.',
  '["One-Touch Automatic Water Dispensing","1200mAh Rechargeable Battery","USB Rechargeable","Compatible with 19L Water Bottles","Suitable 11L / 15L Bottle Necks","Compact and Portable Design","Convenient Everyday Use"]'::jsonb,
  '[{"label":"Product Type","value":"Automatic Water Dispenser Pump"},{"label":"Operation","value":"One-Touch Electric Pump"},{"label":"Battery Capacity","value":"1200mAh"},{"label":"Charging","value":"USB Rechargeable"},{"label":"Main Compatibility","value":"19L Water Bottles"},{"label":"Additional Compatibility","value":"Suitable 11L / 15L Bottle Necks"},{"label":"Cooling","value":"Not Available"},{"label":"Filtration","value":"Not Available"}]'::jsonb,
  '[{"id":"pump","name":"Automatic Water Pump","quantityLabel":"1 Piece","icon":"pump"},{"id":"pipe","name":"Water Pipe","quantityLabel":"1 Piece","icon":"pipe"},{"id":"cable","name":"USB Charging Cable","quantityLabel":"1 Piece","icon":"cable"},{"id":"spout","name":"Stainless Steel Water Outlet / Spout","quantityLabel":"1 Piece","icon":"spout"}]'::jsonb,
  '[{"stepNumber":"Step 1","title":"Attach the Pump","description":"Attach the pump securely to a compatible water bottle.","icon":"attach"},{"stepNumber":"Step 2","title":"Recharge if Needed","description":"Make sure the pump is charged and ready to use.","icon":"charge"},{"stepNumber":"Step 3","title":"Press to Dispense","description":"Press the operating button to dispense water.","icon":"press"}]'::jsonb,
  '{"heading":"Designed for Everyday Water Bottles","description":"Designed for compatible large water bottles, with main compatibility for 19L bottles. Suitable 11L and 15L bottle necks may also fit depending on neck size.","note":"Please check your bottle neck compatibility before ordering."}'::jsonb,
  '[{"id":"img-1","src":"/assets/aistudio/1_cf8410bc.jpg","alt":"Automatic Water Dispenser Pump mounted on a large bottle pouring water into a glass","caption":"Automatic Water Dispenser Pump","mediaType":"image"},{"id":"img-2","src":"/assets/aistudio/2_ce60e043.jpg","alt":"EaseFinds.pk Automatic Electric Water Dispenser Pump features and box overview","caption":"Features & Box Overview","mediaType":"image"},{"id":"vid-3","src":"/assets/aistudio/3_b62a616a.mp4","alt":"Video demonstration of the Automatic Water Dispenser Pump in action","caption":"Product Demo Video","mediaType":"video"},{"id":"img-4-real","src":"/assets/aistudio/4_9a3f7224.jpeg","alt":"Actual product photo showing pump, box, water pipe, USB cable, and stainless steel spout","caption":"Actual Product & Accessories","mediaType":"image"},{"id":"img-4-compare","src":"/assets/aistudio/4_03891a5f.jpg","alt":"One-button operation comparison with traditional water dispenser","caption":"One-Button Operation","mediaType":"image"},{"id":"img-5-dims","src":"/assets/aistudio/5_48061382.jpg","alt":"Dimensions and key specifications overview of the water dispenser pump","caption":"Size & Specifications","mediaType":"image"}]'::jsonb,
  '[{"id":"single","label":"1 Piece","shortLabel":"1 Piece","pieces":1,"pricePkr":1500},{"id":"bundle-2","label":"2 Pieces","shortLabel":"2 Pieces","pieces":2,"pricePkr":2800,"savingsNote":"Save Rs. 200"}]'::jsonb,
  1500,
  2800,
  200,
  true
) ON CONFLICT (slug) DO NOTHING;
