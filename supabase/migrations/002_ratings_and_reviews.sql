-- ============================================================================
-- EaseFinds.pk — Ratings & Reviews Migration
-- Migration: 002_ratings_and_reviews.sql
-- Safe & idempotent to run on top of 001_initial_schema.sql.
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_products_is_active_created
  ON public.products (is_active, created_at ASC);

-- 1. Independent Star Ratings Table
CREATE TABLE IF NOT EXISTS public.ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ratings_product_created
  ON public.ratings (product_id, created_at DESC);

-- 2. Separate Written Reviews Table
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

-- 3. Row Level Security & Grants
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ratings_public_read" ON public.ratings;
CREATE POLICY "ratings_public_read" ON public.ratings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "ratings_public_insert" ON public.ratings;
CREATE POLICY "ratings_public_insert" ON public.ratings
  FOR INSERT WITH CHECK (rating >= 1 AND rating <= 5);

DROP POLICY IF EXISTS "ratings_admin_delete" ON public.ratings;
CREATE POLICY "ratings_admin_delete" ON public.ratings
  FOR DELETE USING (public.is_authorized_admin());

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

GRANT SELECT, INSERT ON public.ratings TO anon, authenticated;
GRANT DELETE ON public.ratings TO authenticated;

GRANT SELECT, INSERT ON public.reviews TO anon, authenticated;
GRANT UPDATE, DELETE ON public.reviews TO authenticated;
