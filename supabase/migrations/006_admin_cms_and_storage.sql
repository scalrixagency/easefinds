-- ============================================================================
-- EaseFinds.pk — Migration 006: Live Storefront CMS & Product Media Storage
-- 100% safe, idempotent & non-destructive to existing orders, ratings,
-- reviews, products, RLS policies, and place_cod_order / place_cod_order_item RPCs.
-- ============================================================================

-- 1. Ensure public.products has all CMS columns (idempotent)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Daily Essentials',
  ADD COLUMN IF NOT EXISTS compare_at_single_pkr integer CHECK (compare_at_single_pkr IS NULL OR compare_at_single_pkr >= 0),
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_flash_deal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS in_stock boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS faq_items jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 2. Storefront CMS Settings Singleton Table (Hero Slides, Banners, Categories, FAQs, Assurances)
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

-- Seed default singleton row cleanly if not already present (never overwrites admin edits)
INSERT INTO public.storefront_settings (id, content)
VALUES ('default', '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 3. Public Storage Bucket for Product & Storefront Banner Media ('product-media')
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

-- 4. Ensure Admin Full Product Permissions Remain Active
DROP POLICY IF EXISTS "products_public_read_active" ON public.products;
CREATE POLICY "products_public_read_active" ON public.products
  FOR SELECT USING (is_active = true OR public.is_authorized_admin());

DROP POLICY IF EXISTS "products_admin_write" ON public.products;
CREATE POLICY "products_admin_write" ON public.products
  FOR ALL USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;

NOTIFY pgrst, 'reload schema';
