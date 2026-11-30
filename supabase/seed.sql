-- Niventa Mart Initial Storefront Seed Data
-- Run after 001_initial_schema.sql

-- 1. Hero Banners (4 cohesive 16:9 banners)
insert into public.banners (title, subtitle, cta_label, image_url, target_url, sort_order, is_active, show_overlay_text)
values
  (
    'Signature Heavyweight Collection',
    '350 GSM brushed cotton fleece hoodies and graphic combos crafted for structured everyday drape.',
    'Explore Collection',
    '/src/assets/images/hero_main_collection_16x9_1796060107446.jpg',
    '/shop',
    1,
    true,
    false
  ),
  (
    '350 GSM Solid Pullover Hoodies',
    'Four essential architectural tones in heavyweight ring-spun fleece with double-lined hoods.',
    'Shop Solid Hoodies',
    '/src/assets/images/hero_solid_hoodies_1796058989059.jpg',
    '/product/premium-350-gsm-solid-color-pullover-hoodie',
    2,
    true,
    true
  ),
  (
    'Paisley Hoodie & Dropshoulder Combo',
    'Coordinated monochrome paisley screen-print hoodie and 260 GSM dropshoulder tee pairing.',
    'View Combo Set',
    '/src/assets/images/hero_paisley_combo_1796058991641.jpg',
    '/product/paisley-hoodie-dropshoulder-tshirt-combo',
    3,
    true,
    true
  ),
  (
    'Minimalist Everyday Capsule',
    'Relaxed oversized cotton essentials engineered for breathable comfort across all seasons.',
    'Browse Essentials',
    '/src/assets/images/hero_urban_capsule_1796058990383.jpg',
    '/categories',
    4,
    true,
    true
  );

-- 2. Primary Advertising Products (First two featured products)
insert into public.products (slug, name, category, description, images, selling_price, compare_at_price, in_stock, variants, is_published, is_featured, display_order)
values
  (
    'premium-350-gsm-solid-color-pullover-hoodie',
    'Premium 350 GSM Solid Color Pullover Hoodie',
    'Hoodies',
    'Crafted from heavyweight 350 GSM brushed cotton fleece with a structured double-layer hood, reinforced kangaroo pocket, and ribbed cuffs that hold their silhouette wear after wear.',
    '["/src/assets/images/product_solid_hoodie_1796058987004.jpg", "/src/assets/images/hero_solid_hoodies_1796058989059.jpg"]'::jsonb,
    1390,
    1650,
    true,
    '[
      {"color":"Black","size":"M","inStock":true},
      {"color":"Black","size":"L","inStock":true},
      {"color":"Black","size":"XL","inStock":true},
      {"color":"Navy","size":"M","inStock":true},
      {"color":"Navy","size":"L","inStock":true},
      {"color":"Cream","size":"M","inStock":true},
      {"color":"Cream","size":"L","inStock":true},
      {"color":"Caramel","size":"L","inStock":true},
      {"color":"Caramel","size":"XL","inStock":true}
    ]'::jsonb,
    true,
    true,
    1
  ),
  (
    'paisley-hoodie-dropshoulder-tshirt-combo',
    'Paisley Hoodie & Dropshoulder T-Shirt Combo',
    'Combos',
    'A complete two-piece streetwear pairing combining our heavyweight black pullover hoodie and matching 260 GSM dropshoulder t-shirt, finished with high-density white paisley screen artwork.',
    '["/src/assets/images/product_paisley_combo_1796058987705.jpg", "/src/assets/images/hero_paisley_combo_1796058991641.jpg"]'::jsonb,
    1890,
    2250,
    true,
    '[
      {"color":"Black","size":"M","inStock":true},
      {"color":"Black","size":"L","inStock":true},
      {"color":"Black","size":"XL","inStock":true}
    ]'::jsonb,
    true,
    true,
    2
  ),
  (
    'heavyweight-260-gsm-dropshoulder-tee',
    'Heavyweight 260 GSM Dropshoulder Tee',
    'T-Shirts',
    'Cut in a relaxed architectural silhouette from 260 GSM combed ring-spun cotton with a thick 1-inch ribbed collar for clean structure.',
    '["/src/assets/images/product_dropshoulder_tee_1796058988981.jpg", "/src/assets/images/hero_urban_capsule_1796058990383.jpg"]'::jsonb,
    690,
    850,
    true,
    '[
      {"color":"Stone Beige","size":"M","inStock":true},
      {"color":"Stone Beige","size":"L","inStock":true},
      {"color":"Olive","size":"M","inStock":true},
      {"color":"Olive","size":"L","inStock":true},
      {"color":"Charcoal","size":"L","inStock":true}
    ]'::jsonb,
    true,
    true,
    3
  )
on conflict (slug) do nothing;

-- 3. Clearly Labeled Sample Reviews (Toggle OFF or replace in Admin before production)
insert into public.customer_reviews (author_name, location, product_title, rating, review_text, is_sample, is_published)
values
  (
    'Tanvir Ahmed (Sample)',
    'Dhanmondi, Dhaka',
    'Premium 350 GSM Solid Color Pullover Hoodie',
    5,
    'হুডির কাপড়টা সত্যিই অনেক মোটা আর নরম। 350 GSM fleece winter-এর জন্য একদম পারফেক্ট, stitching-ও খুব neat।',
    true,
    true
  ),
  (
    'Nafisa Rahman (Sample)',
    'Uttara, Dhaka',
    'Paisley Hoodie & Dropshoulder T-Shirt Combo',
    5,
    'Combo pack-টা ভাইয়ার জন্য নিয়েছিলাম। Paisley print-টা wash করার পরও একদম crisp আছে, fitting-ও দারুণ।',
    true,
    true
  ),
  (
    'Shakib Hasan (Sample)',
    'Agrabad, Chattogram',
    'Premium 350 GSM Solid Color Pullover Hoodie',
    5,
    'Chattogram-এ ৩ দিনের মধ্যেই cash on delivery পেয়েছি। Caramel color-টা ছবি থেকে বাস্তবে আরও সুন্দর লাগে।',
    true,
    true
  ),
  (
    'Mahmudul Karim (Sample)',
    'Mirpur, Dhaka',
    'Heavyweight 260 GSM Dropshoulder Tee',
    5,
    'ড্রপশোল্ডার টি-শার্টের গলার রিব আর ফ্যাব্রিকের ওজন খুবই প্রিমিয়াম। রেগুলার ব্যবহারের জন্য অসাধারণ।',
    true,
    true
  );
