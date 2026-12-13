-- ============================================================================
-- EaseFinds.pk — Complete Production Database Schema & Row Level Security
-- Tables: products, orders, ratings, reviews
-- Safe & idempotent to run directly in Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. Products Table
-- ============================================================================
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
  category text NOT NULL DEFAULT 'Daily Essentials',
  compare_at_single_pkr integer CHECK (compare_at_single_pkr IS NULL OR compare_at_single_pkr >= 0),
  is_featured boolean NOT NULL DEFAULT false,
  is_flash_deal boolean NOT NULL DEFAULT false,
  in_stock boolean NOT NULL DEFAULT true,
  faq_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Daily Essentials',
  ADD COLUMN IF NOT EXISTS compare_at_single_pkr integer CHECK (compare_at_single_pkr IS NULL OR compare_at_single_pkr >= 0),
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_flash_deal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS in_stock boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS faq_items jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_products_is_active_created
  ON public.products (is_active, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_products_category_active
  ON public.products (category, is_active, created_at ASC);

-- ============================================================================
-- 2. Orders Table (Cash on Delivery Orders)
-- ============================================================================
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

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON public.orders (customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_customer_name ON public.orders (customer_name);
CREATE INDEX IF NOT EXISTS idx_orders_product_id ON public.orders (product_id);

-- ============================================================================
-- 3. Ratings Table (Independent 1–5 Star Ratings, Separated From Reviews)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ratings_product_created
  ON public.ratings (product_id, created_at DESC);

-- ============================================================================
-- 4. Reviews Table (Written Customer Feedback & Admin Moderation)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id) ON DELETE CASCADE,
  customer_name text NOT NULL CHECK (
    char_length(trim(customer_name)) >= 2 AND char_length(customer_name) <= 80
  ),
  city text NOT NULL DEFAULT '' CHECK (char_length(city) <= 60),
  comment text NOT NULL CHECK (
    char_length(trim(comment)) >= 10 AND char_length(comment) <= 500
  ),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'rejected')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reviews_status_created
  ON public.reviews (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_product_id
  ON public.reviews (product_id);

-- ============================================================================
-- 5. Admin Authorization Helper & Row Level Security (RLS)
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
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Products policies
DROP POLICY IF EXISTS "products_public_read_active" ON public.products;
CREATE POLICY "products_public_read_active" ON public.products
  FOR SELECT USING (is_active = true OR public.is_authorized_admin());

DROP POLICY IF EXISTS "products_admin_write" ON public.products;
CREATE POLICY "products_admin_write" ON public.products
  FOR ALL USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Orders policies (admin read/update/delete; public COD orders enter via service_role or place_cod_order RPC)
DROP POLICY IF EXISTS "orders_admin_only" ON public.orders;
CREATE POLICY "orders_admin_only" ON public.orders
  FOR ALL USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Ratings policies (public read & submit 1–5 stars; admin can delete)
DROP POLICY IF EXISTS "ratings_public_read" ON public.ratings;
CREATE POLICY "ratings_public_read" ON public.ratings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "ratings_public_insert" ON public.ratings;
CREATE POLICY "ratings_public_insert" ON public.ratings
  FOR INSERT WITH CHECK (rating >= 1 AND rating <= 5);

DROP POLICY IF EXISTS "ratings_admin_delete" ON public.ratings;
CREATE POLICY "ratings_admin_delete" ON public.ratings
  FOR DELETE USING (public.is_authorized_admin());

-- Reviews policies (public read approved & insert pending; admin can read/update/delete all)
DROP POLICY IF EXISTS "reviews_public_read_approved" ON public.reviews;
CREATE POLICY "reviews_public_read_approved" ON public.reviews
  FOR SELECT USING (status = 'approved' OR public.is_authorized_admin());

DROP POLICY IF EXISTS "reviews_public_insert_pending" ON public.reviews;
CREATE POLICY "reviews_public_insert_pending" ON public.reviews
  FOR INSERT WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS "reviews_admin_manage" ON public.reviews;
CREATE POLICY "reviews_admin_manage" ON public.reviews
  FOR ALL USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- Table grants (RLS still enforces row-level access for anon/authenticated)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;

GRANT SELECT, INSERT ON public.ratings TO anon, authenticated;
GRANT DELETE ON public.ratings TO authenticated;
GRANT ALL ON public.ratings TO service_role;

GRANT SELECT, INSERT ON public.reviews TO anon, authenticated;
GRANT UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;

-- ============================================================================
-- 6. Secure COD Order Placement Function (RPC)
-- ============================================================================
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
GRANT EXECUTE ON FUNCTION public.place_cod_order(text, text, text, text, text, integer) TO anon, authenticated, service_role;

-- Multi-product COD order placement RPC (preserves legacy 6-arg place_cod_order)
CREATE OR REPLACE FUNCTION public.place_cod_order_item(
  p_customer_name text,
  p_customer_phone text,
  p_city text,
  p_delivery_address text,
  p_product_id uuid DEFAULT NULL,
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

  IF p_product_id IS NOT NULL THEN
    SELECT * INTO v_product
    FROM public.products
    WHERE id = p_product_id
      AND is_active = true
      AND coalesce(in_stock, true) = true
    LIMIT 1;
  ELSE
    SELECT * INTO v_product
    FROM public.products
    WHERE is_active = true
      AND coalesce(in_stock, true) = true
    ORDER BY created_at ASC
    LIMIT 1;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This product is currently unavailable or out of stock.';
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
    'product_id', v_product.id,
    'product_title', v_product.title,
    'total_pkr', v_total_pkr,
    'created_at', v_created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_cod_order_item(text, text, text, text, uuid, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.place_cod_order_item(text, text, text, text, uuid, text, integer) TO anon, authenticated, service_role;

-- ============================================================================
-- 7. Seed Default Product (Idempotent — Preserves Admin Product Edits)
-- ============================================================================
INSERT INTO public.products (
  slug,
  title,
  tagline,
  category,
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
  compare_at_single_pkr,
  is_featured,
  is_flash_deal,
  in_stock,
  is_active
) VALUES (
  'automatic-water-dispenser-pump',
  'Automatic Water Dispenser Pump',
  'Make Drinking Water Easier Every Day!',
  'Daily Essentials',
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
  1950,
  true,
  true,
  true,
  true
) ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 8. Storefront CMS Settings Singleton & Product Media Storage Bucket
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.storefront_settings (
  id text PRIMARY KEY DEFAULT 'default',
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.storefront_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "storefront_settings_public_read" ON public.storefront_settings;
CREATE POLICY "storefront_settings_public_read" ON public.storefront_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "storefront_settings_admin_write" ON public.storefront_settings;
CREATE POLICY "storefront_settings_admin_write" ON public.storefront_settings
  FOR ALL USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

GRANT SELECT ON public.storefront_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.storefront_settings TO authenticated;
GRANT ALL ON public.storefront_settings TO service_role;

INSERT INTO public.storefront_settings (id, content)
VALUES ('default', '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-media',
  'product-media',
  true,
  26214400,
  ARRAY[
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "product_media_public_read" ON storage.objects;
CREATE POLICY "product_media_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-media');

DROP POLICY IF EXISTS "product_media_admin_insert" ON storage.objects;
CREATE POLICY "product_media_admin_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-media'
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'abdunofficial360@gmail.com'
  );

DROP POLICY IF EXISTS "product_media_admin_update" ON storage.objects;
CREATE POLICY "product_media_admin_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'product-media'
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'abdunofficial360@gmail.com'
  )
  WITH CHECK (
    bucket_id = 'product-media'
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'abdunofficial360@gmail.com'
  );

DROP POLICY IF EXISTS "product_media_admin_delete" ON storage.objects;
CREATE POLICY "product_media_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'product-media'
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'abdunofficial360@gmail.com'
  );

-- Refresh PostgREST schema & privilege cache immediately
NOTIFY pgrst, 'reload schema';
