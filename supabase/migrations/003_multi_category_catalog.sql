-- ============================================================================
-- EaseFinds.pk — Migration 003: Multi-Category Storefront Catalog
-- Safe, additive, and 100% non-destructive to existing orders, ratings,
-- reviews, products, RLS policies, and place_cod_order RPC.
-- ============================================================================

-- 1. Extend public.products with category, merchandising flags, compare-at
--    price, stock status, and per-product FAQs.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Daily Essentials',
  ADD COLUMN IF NOT EXISTS compare_at_single_pkr integer CHECK (compare_at_single_pkr IS NULL OR compare_at_single_pkr >= 0),
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_flash_deal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS in_stock boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS faq_items jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_products_category_active
  ON public.products (category, is_active, created_at ASC);

-- 2. Enrich existing Water Dispenser Pump metadata cleanly without altering its
--    title, description, images, or Rs. 1,500 / Rs. 2,800 pricing.
UPDATE public.products
SET
  category = COALESCE(NULLIF(trim(category), ''), 'Daily Essentials'),
  compare_at_single_pkr = COALESCE(compare_at_single_pkr, 1950),
  is_featured = true,
  is_flash_deal = true,
  in_stock = COALESCE(in_stock, true)
WHERE slug = 'automatic-water-dispenser-pump';

-- 3. Multi-product COD order RPC (keeps legacy 6-arg place_cod_order intact)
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

-- 4. Seed Multi-Category Storefront Catalog (Idempotent — never overwrites existing rows)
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
) VALUES
(
  'multifunction-vegetable-chopper-12-in-1',
  '12-in-1 Multifunction Vegetable Chopper',
  'Dice, Slice & Grate Daily Kitchen Prep in Seconds',
  'Daily Essentials',
  'Cut kitchen prep time in half with this 12-in-1 multifunction vegetable chopper and mandoline slicer. Interchangeable stainless steel blades let you dice onions, slice cucumbers, julienne carrots, and drain directly inside the clear catch container.',
  '["12-in-1 Interchangeable Stainless Steel Blades","Large Clear Catch Container with Non-Slip Base","Built-In Drain Basket for Easy Rinsing","Hand Guard & Cleaning Fork Included","Food-Grade BPA-Free Body"]'::jsonb,
  '[{"label":"Product Type","value":"12-in-1 Vegetable & Fruit Chopper"},{"label":"Blade Material","value":"Rust-Resistant Stainless Steel"},{"label":"Body Material","value":"BPA-Free Food-Grade ABS"},{"label":"Container Capacity","value":"1.5 Litres"},{"label":"Cleaning","value":"Detachable & Hand-Wash Safe"}]'::jsonb,
  '[{"id":"chopper-body","name":"Chopper Container & Lid","quantityLabel":"1 Set","icon":"pump"},{"id":"blades","name":"Interchangeable Blade Inserts","quantityLabel":"7 Blades","icon":"spout"},{"id":"drain","name":"Drain Basket & Hand Guard","quantityLabel":"1 Set","icon":"pipe"},{"id":"brush","name":"Cleaning Claw & Egg Separator","quantityLabel":"1 Set","icon":"cable"}]'::jsonb,
  '[{"stepNumber":"Step 1","title":"Snap In Desired Blade","description":"Lock your chosen dicing or slicing blade firmly into the top lid slot.","icon":"attach"},{"stepNumber":"Step 2","title":"Press & Chop","description":"Place halved vegetables on the blade and press the handle cleanly downward.","icon":"press"},{"stepNumber":"Step 3","title":"Rinse & Drain","description":"Use the built-in basket and cleaning fork to wash parts effortlessly.","icon":"charge"}]'::jsonb,
  '{"heading":"Built for Daily Pakistani Kitchen Prep","description":"Ideal for onions, tomatoes, potatoes, cucumbers, salads, and fruit prep without messy cutting boards.","note":"Use the included hand guard when slicing small items."}'::jsonb,
  '[{"id":"chopper-1","src":"art:multifunction-vegetable-chopper-12-in-1","alt":"12-in-1 Multifunction Vegetable Chopper with blade inserts","caption":"12-in-1 Vegetable Chopper","mediaType":"image"},{"id":"chopper-2","src":"art:multifunction-vegetable-chopper-12-in-1:detail","alt":"Interchangeable blades and drain container overview","caption":"Blades & Drain Basket","mediaType":"image"}]'::jsonb,
  '[{"id":"single","label":"1 Piece","shortLabel":"1 Piece","pieces":1,"pricePkr":2250},{"id":"bundle-2","label":"2 Pieces","shortLabel":"2 Pieces","pieces":2,"pricePkr":4200,"savingsNote":"Save Rs. 300"}]'::jsonb,
  2250,
  4200,
  300,
  2900,
  true,
  true,
  true,
  true
),
(
  'rotating-kitchen-fridge-organizer',
  '360° Rotating Kitchen & Fridge Organizer',
  'Instant Spin Access for Spices, Condiments & Jars',
  'Daily Essentials',
  'Keep kitchen cabinets, countertops, and fridge shelves clutter-free with this 360-degree rotating turntable tray. Raised edges hold jars, bottles, and spice containers securely while spinning smoothly in either direction.',
  '["Smooth 360° Ball-Bearing Rotation","Raised Rim Prevents Bottles From Tipping","Non-Slip Textured Base & Inner Pad","Fits Kitchen Cabinets, Pantries & Refrigerators","Easy Wipe-Clean Surface"]'::jsonb,
  '[{"label":"Product Type","value":"360° Rotating Turntable Organizer"},{"label":"Diameter","value":"28 cm Wide Tray"},{"label":"Material","value":"Thickened PET + Non-Slip TPR"},{"label":"Rotation","value":"Stainless Steel Bearing Track"}]'::jsonb,
  '[{"id":"tray","name":"360° Rotating Organizer Tray","quantityLabel":"1 Piece","icon":"pump"}]'::jsonb,
  '[{"stepNumber":"Step 1","title":"Place on Shelf","description":"Set the turntable flat on your fridge shelf, countertop, or pantry cabinet.","icon":"attach"},{"stepNumber":"Step 2","title":"Arrange Jars","description":"Group spice bottles, sauces, or skincare essentials neatly on the tray.","icon":"charge"},{"stepNumber":"Step 3","title":"Spin to Reach","description":"Rotate smoothly to bring back-row items forward in one touch.","icon":"press"}]'::jsonb,
  '{"heading":"Universal Shelf & Fridge Fit","description":"Sized for standard kitchen cabinets, dining tables, and refrigerator shelves.","note":"Rinse with mild soap and water; do not place in high-heat dishwashers."}'::jsonb,
  '[{"id":"org-1","src":"art:rotating-kitchen-fridge-organizer","alt":"360 Rotating Kitchen and Fridge Organizer Tray","caption":"360° Rotating Organizer","mediaType":"image"}]'::jsonb,
  '[{"id":"single","label":"1 Piece","shortLabel":"1 Piece","pieces":1,"pricePkr":1350},{"id":"bundle-2","label":"2 Pieces","shortLabel":"2 Pieces","pieces":2,"pricePkr":2500,"savingsNote":"Save Rs. 200"}]'::jsonb,
  1350,
  2500,
  200,
  1750,
  false,
  false,
  true,
  true
),
(
  'silicone-sleeping-panda-night-lamp',
  'Silicone Sleeping Panda Night Lamp',
  'Soft Tap-to-Dim Warm Glow for Bedrooms & Kids',
  'Tech & Gadgets',
  'Add a calming warm glow to bedrooms, nurseries, and desks with this squishy BPA-free silicone Panda night lamp. Tap the lamp gently to switch brightness levels or set the built-in sleep timer before bed.',
  '["Soft Washable BPA-Free Silicone Body","Tap Sensor for 3 Brightness Levels","USB-C Rechargeable Long-Lasting Battery","30-Minute Auto Sleep Timer Mode","Eye-Comfort Warm Ambient Glow"]'::jsonb,
  '[{"label":"Product Type","value":"Touch Silicone Night Lamp"},{"label":"Charging Port","value":"USB Type-C Rechargeable"},{"label":"Battery Capacity","value":"1200mAh Built-in"},{"label":"Brightness Modes","value":"Low / Medium / High + 30m Timer"}]'::jsonb,
  '[{"id":"lamp","name":"Silicone Panda Night Lamp","quantityLabel":"1 Piece","icon":"pump"},{"id":"cable","name":"USB-C Charging Cable","quantityLabel":"1 Piece","icon":"cable"}]'::jsonb,
  '[{"stepNumber":"Step 1","title":"Charge via USB","description":"Plug in the included USB cable until the indicator signals full charge.","icon":"charge"},{"stepNumber":"Step 2","title":"Switch On Base","description":"Toggle the bottom switch to ON or 30-minute timer mode.","icon":"attach"},{"stepNumber":"Step 3","title":"Tap to Dim","description":"Pat the silicone panda softly to cycle through warm brightness levels.","icon":"press"}]'::jsonb,
  '{"heading":"Safe Cord-Free Bedside Lighting","description":"Cool-to-touch silicone shell makes it suitable for kids rooms, study desks, and bedside tables.","note":"Recharge with any standard 5V USB adapter or power bank."}'::jsonb,
  '[{"id":"panda-1","src":"art:silicone-sleeping-panda-night-lamp","alt":"Silicone Sleeping Panda Night Lamp with warm glow","caption":"Sleeping Panda Night Lamp","mediaType":"image"},{"id":"panda-2","src":"art:silicone-sleeping-panda-night-lamp:detail","alt":"Tap dimming modes and USB rechargeable base","caption":"Touch Modes & USB Charging","mediaType":"image"}]'::jsonb,
  '[{"id":"single","label":"1 Piece","shortLabel":"1 Piece","pieces":1,"pricePkr":1850},{"id":"bundle-2","label":"2 Pieces","shortLabel":"2 Pieces","pieces":2,"pricePkr":3450,"savingsNote":"Save Rs. 250"}]'::jsonb,
  1850,
  3450,
  250,
  2400,
  true,
  true,
  true,
  true
),
(
  'wireless-dual-clip-microphone',
  'Wireless Dual-Channel Clip Microphone',
  'Clear Plug & Play Voice Recording for Reels & Calls',
  'Tech & Gadgets',
  'Record crisp, noise-reduced audio for videos, online classes, interviews, and reels without tangled wires. Simply plug the compact receiver into your phone and clip on the lightweight wireless transmitters — no app required.',
  '["Dual Wireless Lavalier Microphones Included","Plug & Play Receiver (Type-C + Lightning Adapter)","Smart Background Noise Reduction","Up to 20m Wireless Range","Rechargeable Battery for Hours of Recording"]'::jsonb,
  '[{"label":"Product Type","value":"Wireless Dual Lavalier Mic Kit"},{"label":"Connectivity","value":"2.4GHz Plug & Play"},{"label":"Compatibility","value":"USB-C & iPhone Adapter Included"},{"label":"Transmission Range","value":"Up to 20 Meters (Open)"}]'::jsonb,
  '[{"id":"mics","name":"Wireless Clip Microphones","quantityLabel":"2 Pieces","icon":"pump"},{"id":"rx","name":"Plug-In Receiver + Adapter","quantityLabel":"1 Set","icon":"spout"},{"id":"usb","name":"Charging Cable","quantityLabel":"1 Piece","icon":"cable"}]'::jsonb,
  '[{"stepNumber":"Step 1","title":"Plug In Receiver","description":"Insert the receiver into your phone charging port (use included adapter if needed).","icon":"attach"},{"stepNumber":"Step 2","title":"Power On Mic","description":"Hold the mic button for 2 seconds until the indicator light turns steady green.","icon":"charge"},{"stepNumber":"Step 3","title":"Clip & Record","description":"Clip onto your collar and open your camera or voice app to record cleanly.","icon":"press"}]'::jsonb,
  '{"heading":"Works Across Android & iPhone","description":"Compatible with modern USB-C smartphones and iOS Lightning devices using the included adapter.","note":"Enable OTG in settings on select Android models if needed."}'::jsonb,
  '[{"id":"mic-1","src":"art:wireless-dual-clip-microphone","alt":"Wireless Dual-Channel Clip Microphone kit with receiver","caption":"Wireless Dual Mic Kit","mediaType":"image"}]'::jsonb,
  '[{"id":"single","label":"1 Kit (2 Mics)","shortLabel":"1 Kit","pieces":1,"pricePkr":2400},{"id":"bundle-2","label":"2 Kits (4 Mics)","shortLabel":"2 Kits","pieces":2,"pricePkr":4500,"savingsNote":"Save Rs. 300"}]'::jsonb,
  2400,
  4500,
  300,
  3100,
  true,
  true,
  true,
  true
),
(
  'magnetic-360-foldable-phone-holder',
  '360° Magnetic Foldable Phone Holder',
  'Strong Alloy Vacuum & Mag-Lock Mount for Car & Desk',
  'Tech & Gadgets',
  'Mount your smartphone securely on dashboards, mirrors, gym equipment, or office desks with this compact folding alloy magnetic holder. Features multi-axis 360-degree rotation and strong magnet grip even on bumpy roads.',
  '["Strong Multi-Magnet Hold for All Phones","360° Rotating & Folding Alloy Arm","Works on Car Dashboards, Desks & Glass","Includes Metal Ring for Non-MagSafe Cases","Pocket-Size Foldable Profile"]'::jsonb,
  '[{"label":"Product Type","value":"Foldable Magnetic Phone Mount"},{"label":"Material","value":"Zinc Alloy + Silicone Pad"},{"label":"Rotation","value":"360° Swivel + Dual Pivot"},{"label":"Compatibility","value":"4.7 to 7.0 inch Smartphones"}]'::jsonb,
  '[{"id":"holder","name":"Magnetic Foldable Phone Mount","quantityLabel":"1 Piece","icon":"pump"},{"id":"ring","name":"Magnetic Metal Ring Sticker","quantityLabel":"1 Piece","icon":"spout"}]'::jsonb,
  '[{"stepNumber":"Step 1","title":"Clean Surface","description":"Wipe your dashboard or desk area clean and dry before mounting.","icon":"attach"},{"stepNumber":"Step 2","title":"Lock Base","description":"Press and twist the suction base lock firmly into position.","icon":"charge"},{"stepNumber":"Step 3","title":"Snap & Adjust","description":"Place your phone on the magnetic pad and tilt to your ideal viewing angle.","icon":"press"}]'::jsonb,
  '{"heading":"Universal Smartphone Fit","description":"Works directly with magnetic phone cases or any phone using the included slim metal ring.","note":"Let adhesive pad settle for 12 hours on textured surfaces before heavy use."}'::jsonb,
  '[{"id":"holder-1","src":"art:magnetic-360-foldable-phone-holder","alt":"360 Magnetic Foldable Phone Holder","caption":"Magnetic Foldable Holder","mediaType":"image"}]'::jsonb,
  '[{"id":"single","label":"1 Piece","shortLabel":"1 Piece","pieces":1,"pricePkr":1150},{"id":"bundle-2","label":"2 Pieces","shortLabel":"2 Pieces","pieces":2,"pricePkr":2100,"savingsNote":"Save Rs. 200"}]'::jsonb,
  1150,
  2100,
  200,
  1500,
  false,
  false,
  true,
  true
),
(
  'thermal-knee-support-massage-brace',
  'Thermal Knee Support & Vibration Brace',
  'Soothing Adjustable Warmth & Gentle Relief at Home',
  'Health & Wellness',
  'Designed for everyday leg relaxation after long hours of standing, walking, or exercise. This adjustable wrap-around knee brace combines gentle warming levels with soothing vibration modes and a cord-free rechargeable battery.',
  '["3 Adjustable Warmth Levels (Low / Med / High)","3 Gentle Vibration Comfort Modes","Cordless USB Rechargeable Operation","Adjustable Breathable Wrap Fits Most Knees","Simple One-Button LED Touch Control"]'::jsonb,
  '[{"label":"Product Type","value":"Thermal Comfort Knee Wrap"},{"label":"Heat Settings","value":"3 Gentle Warmth Levels"},{"label":"Charging","value":"USB Type-C Rechargeable"},{"label":"Fit","value":"Adjustable Velcro Strap"}]'::jsonb,
  '[{"id":"brace","name":"Thermal Knee Comfort Wrap","quantityLabel":"1 Piece","icon":"pump"},{"id":"cable","name":"USB Charging Cable","quantityLabel":"1 Piece","icon":"cable"}]'::jsonb,
  '[{"stepNumber":"Step 1","title":"Wrap Around Knee","description":"Fasten the breathable straps comfortably without over-tightening.","icon":"attach"},{"stepNumber":"Step 2","title":"Select Warmth","description":"Press the heat button to choose your preferred comfort level.","icon":"charge"},{"stepNumber":"Step 3","title":"Relax 15 Minutes","description":"Sit comfortably while the gentle warmth and vibration soothe tired joints.","icon":"press"}]'::jsonb,
  '{"heading":"Non-Medical Everyday Comfort","description":"Suitable for knees, elbows, or shoulders during rest at home or after workouts.","note":"Personal comfort device — not intended as a medical treatment or diagnosis."}'::jsonb,
  '[{"id":"knee-1","src":"art:thermal-knee-support-massage-brace","alt":"Thermal Knee Support and Vibration Comfort Brace","caption":"Thermal Knee Comfort Brace","mediaType":"image"}]'::jsonb,
  '[{"id":"single","label":"1 Piece","shortLabel":"1 Piece","pieces":1,"pricePkr":2650},{"id":"bundle-2","label":"2 Pieces (Pair)","shortLabel":"2 Pieces","pieces":2,"pricePkr":4950,"savingsNote":"Save Rs. 350"}]'::jsonb,
  2650,
  4950,
  350,
  3400,
  true,
  true,
  true,
  true
),
(
  'ergonomic-back-posture-corrector',
  'Adjustable Ergonomic Back Posture Support',
  'Lightweight Breathable Shoulder & Spine Alignment Belt',
  'Health & Wellness',
  'Stay comfortable during long office desk sessions or study hours with this breathable ergonomic posture support strap. Soft padded shoulder straps gently encourage upright sitting posture under or over everyday clothing.',
  '["Breathable Neoprene & Soft Padded Straps","Adjustable Hook-and-Loop Fit for Men & Women","Lightweight & Discreet Under Casual Shirts","Gentle Everyday Sitting & Desk Support","Easy Solo Put-On Design"]'::jsonb,
  '[{"label":"Product Type","value":"Ergonomic Posture Support Belt"},{"label":"Material","value":"Breathable Perforated Neoprene"},{"label":"Size","value":"Adjustable Universal Fit"},{"label":"Care","value":"Hand Washable Cold Water"}]'::jsonb,
  '[{"id":"belt","name":"Adjustable Posture Support Belt","quantityLabel":"1 Piece","icon":"pump"}]'::jsonb,
  '[{"stepNumber":"Step 1","title":"Slip On Straps","description":"Wear like a lightweight backpack with the padded support resting against your upper back.","icon":"attach"},{"stepNumber":"Step 2","title":"Adjust Tension","description":"Pull the side straps forward for gentle, comfortable alignment.","icon":"charge"},{"stepNumber":"Step 3","title":"Build Daily Habit","description":"Wear 20–30 minutes daily during desk work or walking.","icon":"press"}]'::jsonb,
  '{"heading":"Comfortable Everyday Desk Companion","description":"Adjustable chest and shoulder straps accommodate most adult sizes comfortably.","note":"Adjust loosely for gentle comfort rather than tight restriction."}'::jsonb,
  '[{"id":"posture-1","src":"art:ergonomic-back-posture-corrector","alt":"Adjustable Ergonomic Back Posture Support","caption":"Ergonomic Posture Support","mediaType":"image"}]'::jsonb,
  '[{"id":"single","label":"1 Piece","shortLabel":"1 Piece","pieces":1,"pricePkr":1250},{"id":"bundle-2","label":"2 Pieces","shortLabel":"2 Pieces","pieces":2,"pricePkr":2300,"savingsNote":"Save Rs. 200"}]'::jsonb,
  1250,
  2300,
  200,
  1650,
  false,
  false,
  true,
  true
),
(
  'electric-foot-callus-care-kit',
  'Rechargeable Electric Foot & Callus Care Kit',
  'Smooth Heels Safely at Home with 3 Quartz Rollers',
  'Health & Wellness',
  'Refresh rough, dry heels safely from home with this rechargeable electric foot care tool. Features dual-speed gentle rotation, three interchangeable mineral rollers, and a washable head for effortless weekly self-care.',
  '["2 Gentle Speed Settings for Dry Heels","3 Replaceable Fine, Medium & Coarse Rollers","USB Rechargeable Cordless Design","Built-In LED Light for Clear Visibility","Detachable Washable Roller Head"]'::jsonb,
  '[{"label":"Product Type","value":"Electric Foot Care Tool"},{"label":"Speed Modes","value":"2 Speed Levels"},{"label":"Charging","value":"USB Rechargeable"},{"label":"Rollers Included","value":"3 Quartz Mineral Heads"}]'::jsonb,
  '[{"id":"tool","name":"Electric Foot Care Device","quantityLabel":"1 Piece","icon":"pump"},{"id":"rollers","name":"Quartz Grinding Rollers","quantityLabel":"3 Pieces","icon":"spout"},{"id":"cable","name":"USB Charging Cable & Brush","quantityLabel":"1 Set","icon":"cable"}]'::jsonb,
  '[{"stepNumber":"Step 1","title":"Soak & Dry Feet","description":"Wash and thoroughly dry feet before beginning.","icon":"attach"},{"stepNumber":"Step 2","title":"Glide Gently","description":"Select speed 1 or 2 and glide lightly over rough skin without pressing hard.","icon":"press"},{"stepNumber":"Step 3","title":"Rinse & Moisturize","description":"Rinse off the roller head under water and apply foot cream afterwards.","icon":"charge"}]'::jsonb,
  '{"heading":"Simple Weekly Foot Grooming","description":"Designed for smooth cosmetic heel care at home without salon trips.","note":"Use gently on dry intact skin only."}'::jsonb,
  '[{"id":"foot-1","src":"art:electric-foot-callus-care-kit","alt":"Rechargeable Electric Foot and Callus Care Kit","caption":"Electric Foot Care Kit","mediaType":"image"}]'::jsonb,
  '[{"id":"single","label":"1 Set","shortLabel":"1 Set","pieces":1,"pricePkr":1950},{"id":"bundle-2","label":"2 Sets","shortLabel":"2 Sets","pieces":2,"pricePkr":3650,"savingsNote":"Save Rs. 250"}]'::jsonb,
  1950,
  3650,
  250,
  2550,
  false,
  true,
  true,
  true
)
ON CONFLICT (slug) DO NOTHING;

NOTIFY pgrst, 'reload schema';
