-- ============================================================================
-- EaseFinds.pk — Migration 004: Clean Up Extra Seeded Dummy Products &
-- Keep Only 2 Active Products (Automatic Water Dispenser Pump + Panda Lamp)
-- 100% safe for existing orders, historical snapshots, ratings, reviews & RPCs.
-- ============================================================================

-- 1. Ensure catalog columns exist cleanly
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Daily Essentials',
  ADD COLUMN IF NOT EXISTS compare_at_single_pkr integer CHECK (compare_at_single_pkr IS NULL OR compare_at_single_pkr >= 0),
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_flash_deal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS in_stock boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS faq_items jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 2. Safely remove the 7 extra dummy seeded products when unreferenced by orders,
--    or deactivate them (is_active = false) if historical orders reference them.
UPDATE public.products
SET is_active = false,
    is_featured = false,
    is_flash_deal = false,
    updated_at = now()
WHERE slug IN (
  'multifunction-vegetable-chopper-12-in-1',
  'rotating-kitchen-fridge-organizer',
  'wireless-dual-clip-microphone',
  'magnetic-360-foldable-phone-holder',
  'thermal-knee-support-massage-brace',
  'ergonomic-back-posture-corrector',
  'electric-foot-callus-care-kit'
);

DELETE FROM public.products p
WHERE p.slug IN (
  'multifunction-vegetable-chopper-12-in-1',
  'rotating-kitchen-fridge-organizer',
  'wireless-dual-clip-microphone',
  'magnetic-360-foldable-phone-holder',
  'thermal-knee-support-massage-brace',
  'ergonomic-back-posture-corrector',
  'electric-foot-callus-care-kit'
)
AND NOT EXISTS (
  SELECT 1
  FROM public.orders o
  WHERE o.product_id = p.id
);

-- 3. Keep Automatic Water Dispenser Pump active in Daily Essentials
UPDATE public.products
SET
  category = 'Daily Essentials',
  is_featured = true,
  is_flash_deal = true,
  in_stock = true,
  is_active = true,
  updated_at = now()
WHERE slug = 'automatic-water-dispenser-pump';

-- 4. Upsert Panda Lamp (Tech & Gadgets) with full rich details & attached media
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
  'silicone-sleeping-panda-night-lamp',
  'Panda Lamp',
  'Soft Tap-to-Dim Warm Glow for Peaceful Nights!',
  'Tech & Gadgets',
  'Add a cozy, calming warm glow to any bedroom, study desk, or kids room with the Panda Silicone Night Lamp.' || E'\n' ||
  'Crafted from skin-friendly soft BPA-free silicone, it stays cool to the touch, adjusts across 3 warm brightness levels with a gentle tap, and includes a 30-minute auto sleep timer and Type-C rechargeable battery.',
  '[
    "Tap Control with 3 Warm Brightness Levels",
    "BPA-Free Skin-Friendly Soft Silicone Body",
    "30-Minute Auto Sleep Timer Mode",
    "1200mAh Built-In Rechargeable Battery",
    "USB Type-C Convenient Charging Port",
    "Eye-Comfort Anti-Glare Night Glow",
    "Cordless & Safe for Kids, Desks & Bedside"
  ]'::jsonb,
  '[
    {"label":"Product Type","value":"Panda Silicone Night Lamp"},
    {"label":"Brightness Control","value":"Touch / Tap Sensor (3 Levels)"},
    {"label":"Timer Mode","value":"30-Minute Auto Shut-Off Switch"},
    {"label":"Body Material","value":"BPA-Free Soft Washable Silicone + ABS"},
    {"label":"Battery Capacity","value":"1200mAh Rechargeable"},
    {"label":"Charging Port","value":"USB Type-C"},
    {"label":"Light Tone","value":"Soft Warm Eye-Comfort Glow"},
    {"label":"Corded Power","value":"Cordless Portable Use"}
  ]'::jsonb,
  '[
    {"id":"lamp","name":"Panda Silicone Night Lamp","quantityLabel":"1 Piece","icon":"pump"},
    {"id":"cable","name":"USB Type-C Charging Cable","quantityLabel":"1 Piece","icon":"cable"},
    {"id":"box","name":"Printed Gift Packaging Box","quantityLabel":"1 Piece","icon":"spout"}
  ]'::jsonb,
  '[
    {"stepNumber":"Step 1","title":"Charge via USB Type-C","description":"Connect the included Type-C cable to charge the built-in 1200mAh battery before wireless use.","icon":"charge"},
    {"stepNumber":"Step 2","title":"Choose ON or 30m Timer","description":"Toggle the base switch to steady ON mode or set the 30-minute automatic sleep timer.","icon":"attach"},
    {"stepNumber":"Step 3","title":"Tap to Adjust Brightness","description":"Pat the soft silicone panda body gently to cycle through low, medium, and warm bright glow.","icon":"press"}
  ]'::jsonb,
  '{
    "heading":"Designed for Bedside Tables, Nurseries & Study Desks",
    "description":"Cool-to-touch soft silicone stays comfortable in children rooms, bedrooms, and workspaces without harsh blue glare.",
    "note":"Charges conveniently with any standard 5V USB adapter, laptop port, or power bank."
  }'::jsonb,
  '[
    {"id":"panda-heat","question":"Does the Panda Lamp get hot when left on?","answer":"No. It uses a low-heat warm LED inside a soft silicone shell so it remains cool to the touch."},
    {"id":"panda-timer","question":"How does the 30-minute sleep timer work?","answer":"Flip the switch on the bottom base to the 30m timer setting and the lamp automatically switches off after 30 minutes."},
    {"id":"panda-brightness","question":"How do I change the brightness?","answer":"Simply tap or gently pat the silicone panda to switch between 3 warm brightness levels."},
    {"id":"panda-rechargeable","question":"Does it require disposable batteries?","answer":"No. It includes a built-in rechargeable battery with a rear USB Type-C charging port and cable."},
    {"id":"panda-box","question":"What comes inside the box?","answer":"Each pack includes 1 Panda Silicone Night Lamp, 1 USB Type-C charging cable, and retail box packaging."},
    {"id":"panda-cod","question":"Is Cash on Delivery available?","answer":"Yes. Cash on Delivery and Allow to Open parcel inspection are available across serviceable cities in Pakistan."}
  ]'::jsonb,
  '[
    {"id":"panda-img-1","src":"/assets/aistudio/S1f16297636704ae89c7a80b07b9b85aeT_bea724d0.jpg","alt":"Panda Lamp glowing warmly on a bedside table","caption":"Warm Cozy Night Glow","mediaType":"image"},
    {"id":"panda-img-2","src":"/assets/aistudio/S3480aae2a5b5476db078b0e496784a78O.jpg_720x720q80_44f4463f.jpg","alt":"Panda Silicone Lamp with box and warm illumination comparison","caption":"Lamp & Retail Box","mediaType":"image"},
    {"id":"panda-vid-1","src":"/assets/aistudio/WhatsApp_Video_2026-11-06_at_5.59.15_AM_7f37995f.mp4","alt":"Unboxing and live tap brightness demonstration video of the Panda Lamp","caption":"Unboxing & Tap Demo Video","mediaType":"video"},
    {"id":"panda-img-3","src":"/assets/aistudio/3d5f2e6591f91f1a6c46db6b912c624f_f6a2d6e7.jpeg","alt":"Panda Lamp 30-minute timer, soft silicone material, and eye-comfort light overview","caption":"Timer & Silicone Features","mediaType":"image"}
  ]'::jsonb,
  '[
    {"id":"single","label":"1 Piece","shortLabel":"1 Piece","pieces":1,"pricePkr":1850},
    {"id":"bundle-2","label":"2 Pieces","shortLabel":"2 Pieces","pieces":2,"pricePkr":3450,"savingsNote":"Save Rs. 250"}
  ]'::jsonb,
  1850,
  3450,
  250,
  2400,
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
