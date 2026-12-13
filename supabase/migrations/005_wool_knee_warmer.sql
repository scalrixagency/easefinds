-- ============================================================================
-- EaseFinds.pk — Migration 005: Upsert Wool Knee Warmer (Health & Wellness)
-- 100% safe & non-destructive to existing orders, ratings, reviews, RLS/RPCs,
-- Automatic Water Dispenser Pump, and Panda Lamp.
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Daily Essentials',
  ADD COLUMN IF NOT EXISTS compare_at_single_pkr integer CHECK (compare_at_single_pkr IS NULL OR compare_at_single_pkr >= 0),
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_flash_deal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS in_stock boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS faq_items jsonb NOT NULL DEFAULT '[]'::jsonb;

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
  faq_items,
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
  'wool-knee-warmer',
  'Wool Knee Warmer',
  'Cozy Thick Fleece-Lined Warmth & Adjustable Knee Comfort',
  'Health & Wellness',
  'Keep your knees comfortably warm through chilly mornings, cold nights, and outdoor commutes with the Thick Wool Knee Warmer.' || E'\n' ||
  'Knitted from a soft, stretchy ribbed exterior with an ultra-plush fleece wool pad lined directly over the knee joint and an adjustable stay-put strap, it wraps securely without slipping or feeling bulky under trousers or shalwar kameez.',
  '[
    "Thick Plush Fleece-Lined Thermal Knee Pad",
    "Soft Ribbed Stretch Knit for All-Day Comfort",
    "Adjustable Top Fastener Strap Prevents Slipping",
    "Protects Knees Against Cold Drafts & Winter Chill",
    "Breathable Cozy Wear Indoors, Sleeping & Commuting",
    "Fits Comfortably Over Skin or Everyday Trousers",
    "Includes Full Pair (2 Knee Warmer Sleeves)"
  ]'::jsonb,
  '[
    {"label":"Product Type","value":"Thermal Wool Knee Warmer Sleeves"},
    {"label":"Pack Quantity","value":"1 Pair (2 Sleeves — Left & Right)"},
    {"label":"Inner Lining","value":"Thick Plush Fleece Wool Pad"},
    {"label":"Outer Material","value":"Soft Stretch Ribbed Knit Blend"},
    {"label":"Fit & Closure","value":"Elastic Stretch + Adjustable Top Strap"},
    {"label":"Color","value":"Charcoal Grey"},
    {"label":"Size","value":"Universal Adult Stretch Fit"},
    {"label":"Care Instructions","value":"Hand Wash Cold · Air Dry Flat"}
  ]'::jsonb,
  '[
    {"id":"sleeves","name":"Wool Knee Warmer Sleeves (Left & Right)","quantityLabel":"1 Pair (2 Pcs)","icon":"pump"},
    {"id":"straps","name":"Integrated Adjustable Non-Slip Top Straps","quantityLabel":"Built-In Pair","icon":"spout"}
  ]'::jsonb,
  '[
    {"stepNumber":"Step 1","title":"Slide Over Knee","description":"Pull each sleeve smoothly over your knee with the plush fleece wool pad centered directly over the kneecap.","icon":"attach"},
    {"stepNumber":"Step 2","title":"Adjust the Top Strap","description":"Fasten the elastic top hook-and-loop strap gently for a snug, non-slip fit that stays comfortable while walking or sitting.","icon":"press"},
    {"stepNumber":"Step 3","title":"Enjoy Warm Cozy Support","description":"Wear comfortably at home, during winter prayers, while sleeping, or under loose outerwear on bike rides and commutes.","icon":"charge"}
  ]'::jsonb,
  '{
    "heading":"Universal Adult Fit & Everyday Care",
    "description":"High-elasticity ribbed knit stretches comfortably to suit most men and women, while the adjustable top strap lets you customize tension around the upper thigh without pinching.",
    "note":"Designed for everyday warmth and cozy knee protection — not intended as a medical device. Hand wash gently in cool water and lay flat to dry."
  }'::jsonb,
  '[
    {"id":"wool-pair","question":"Does one order include a pair (both knees)?","answer":"Yes. Each 1 Pair unit includes 2 matching Wool Knee Warmer sleeves (for both left and right knees)."},
    {"id":"wool-slip","question":"Will it slide down while walking?","answer":"No. The ribbed elastic cuff and adjustable top fastener strap keep the warmer securely in place during walking, sitting, or sleeping."},
    {"id":"wool-itch","question":"Is the wool lining scratchy on bare skin?","answer":"No. The inner knee panel uses ultra-soft plush fleece wool designed to feel smooth and cozy directly over skin or leggings."},
    {"id":"wool-size","question":"What sizes does it fit?","answer":"It features a stretchable ribbed knit sleeve with an adjustable strap engineered to fit most adult leg sizes comfortably."},
    {"id":"wool-wash","question":"Can I wash the Wool Knee Warmer?","answer":"Yes. Hand wash gently in cold water with mild detergent and dry flat away from direct heat to keep the plush fleece soft."},
    {"id":"wool-cod","question":"Is Cash on Delivery available?","answer":"Yes. Free Delivery, Cash on Delivery, and Allow to Open parcel inspection are available across serviceable cities in Pakistan."}
  ]'::jsonb,
  '[
    {"id":"wool-img-1","src":"/assets/aistudio/imgi_273_1001729172_41766f95.jpeg","alt":"Wool Knee Warmer thick wool inside, protective fit, and adjustable strap overview","caption":"Warm Wool Knee Warmer Overview","mediaType":"image"},
    {"id":"wool-img-2","src":"/assets/aistudio/imgi_17_167856601359030667_700x_0b8eadd3.jpg","alt":"Wool Knee Warmer pair worn on knees alongside thick plush fleece lining flat-lay","caption":"Worn View & Plush Wool Lining","mediaType":"image"},
    {"id":"wool-img-3","src":"/assets/aistudio/imgi_242_ChatGPTImageOct10_2025_12_23_11PM_d2b3c1fd.jpeg","alt":"Wool Knee Warmer adjustable strap fastening and thick interior wool fleece close-ups","caption":"Adjustable Strap & Fleece Details","mediaType":"image"}
  ]'::jsonb,
  '[
    {"id":"single","label":"1 Pair","shortLabel":"1 Pair","pieces":1,"pricePkr":1350},
    {"id":"bundle-2","label":"2 Pairs","shortLabel":"2 Pairs","pieces":2,"pricePkr":2500,"savingsNote":"Save Rs. 200"}
  ]'::jsonb,
  1350,
  2500,
  200,
  1750,
  true,
  true,
  true,
  true
)
ON CONFLICT (slug) DO UPDATE SET
  title = EXCLUDED.title,
  tagline = EXCLUDED.tagline,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  features = EXCLUDED.features,
  specifications = EXCLUDED.specifications,
  box_contents = EXCLUDED.box_contents,
  how_to_use = EXCLUDED.how_to_use,
  compatibility = EXCLUDED.compatibility,
  faq_items = EXCLUDED.faq_items,
  images = EXCLUDED.images,
  offers = EXCLUDED.offers,
  price_single_pkr = EXCLUDED.price_single_pkr,
  price_bundle_pkr = EXCLUDED.price_bundle_pkr,
  bundle_savings_pkr = EXCLUDED.bundle_savings_pkr,
  compare_at_single_pkr = EXCLUDED.compare_at_single_pkr,
  is_featured = true,
  is_flash_deal = true,
  in_stock = true,
  is_active = true,
  updated_at = now();

NOTIFY pgrst, 'reload schema';
