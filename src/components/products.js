/**
 * Glow Beauty Store - Product Catalog Loader & Offline Fallback Data
 */

const fallbackCategoriesData = [
  { slug: "makeup", name: "Makeup", icon: "💄", description: "Lipsticks, foundations & palettes", productCount: 5 },
  { slug: "skincare", name: "Skincare", icon: "🧴", description: "Serums, gels & SPF", productCount: 4 },
  { slug: "haircare", name: "Haircare", icon: "✨", description: "Hair oils & scalp care", productCount: 1 },
  { slug: "fragrances", name: "Fragrances", icon: "🌸", description: "Luxury perfumes & mists", productCount: 1 },
  { slug: "bath-and-body", name: "Bath & Body", icon: "🛁", description: "Body butters & washes", productCount: 1 },
  { slug: "beauty-tools", name: "Beauty Tools", icon: "🪞", description: "Brushes & facial rollers", productCount: 1 },
  { slug: "personal-care", name: "Personal Care", icon: "🌿", description: "Daily lip & hand care", productCount: 1 }
];

const fallbackProductsData = [
  {
    id: "prod-1",
    name: "Velvet Matte Liquid Lipstick - Berry Rose",
    brand: "M.A.C Cosmetics",
    category: "makeup",
    price: 1850,
    originalPrice: 2200,
    discount: "16% OFF",
    rating: 4.8,
    reviewsCount: 1420,
    tag: "Bestseller",
    image: "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=600&q=80",
    description: "Long-lasting, smudge-proof velvet liquid lipstick infused with hydrating vitamin E.",
    stockQuantity: 45
  },
  {
    id: "prod-2",
    name: "Fit Me Matte + Poreless Liquid Foundation",
    brand: "Maybelline New York",
    category: "makeup",
    price: 549,
    originalPrice: 699,
    discount: "21% OFF",
    rating: 4.6,
    reviewsCount: 3890,
    tag: "Trending",
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=600&q=80",
    description: "Lightweight, breathable liquid formula that refines pores and leaves a natural matte finish.",
    stockQuantity: 80
  },
  {
    id: "prod-3",
    name: "Rose Gold Sunset 18-Shade Eyeshadow Palette",
    brand: "Huda Beauty",
    category: "makeup",
    price: 4350,
    originalPrice: 5375,
    discount: "19% OFF",
    rating: 4.9,
    reviewsCount: 860,
    tag: "Recommended",
    image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?auto=format&fit=crop&w=600&q=80",
    description: "Highly pigmented duo-chromes, buttery mattes and dazzling glitters for day-to-night looks.",
    stockQuantity: 30
  },
  {
    id: "prod-4",
    name: "Hyaluronic Acid 2% + B5 Hydration Serum",
    brand: "The Ordinary",
    category: "skincare",
    price: 700,
    originalPrice: 850,
    discount: "18% OFF",
    rating: 4.7,
    reviewsCount: 5210,
    tag: "Bestseller",
    image: "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80",
    description: "Water-based formulation combining low, medium, and high molecular-weight hyaluronic acid molecules.",
    stockQuantity: 100
  },
  {
    id: "prod-5",
    name: "Eau De Parfum - Bloom Petals 50ml",
    brand: "Gucci",
    category: "fragrances",
    price: 6850,
    originalPrice: 7900,
    discount: "13% OFF",
    rating: 4.9,
    reviewsCount: 412,
    tag: "Recommended",
    image: "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=600&q=80",
    description: "An intoxicating blend of tuberose, jasmine bud extract, and Rangoon Creeper for a floral signature.",
    stockQuantity: 20
  },
  {
    id: "prod-6",
    name: "Glow & Dew Multi-Action Cheek & Lip Tint",
    brand: "Glow Botanicals",
    category: "makeup",
    price: 699,
    originalPrice: 999,
    discount: "30% OFF",
    rating: 4.5,
    reviewsCount: 978,
    tag: "New Arrival",
    image: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80",
    description: "Creamy, blendable multi-pot tint enriched with beetroot extract and jojoba seed oil.",
    stockQuantity: 65
  },
  {
    id: "prod-7",
    name: "Radiant Rose Hip Seed Cold-Pressed Face Oil",
    brand: "Kama Ayurveda",
    category: "skincare",
    price: 1950,
    originalPrice: 2400,
    discount: "19% OFF",
    rating: 4.8,
    reviewsCount: 654,
    tag: "Trending",
    image: "https://images.unsplash.com/photo-1608248597359-71c19b0d1935?auto=format&fit=crop&w=600&q=80",
    description: "Pure, virgin organic seed oil that hydrates, revitalizes tone, and smooths fine texture.",
    stockQuantity: 40
  },
  {
    id: "prod-8",
    name: "Voluminous Lash Paradise Waterproof Mascara",
    brand: "L'Oréal Paris",
    category: "makeup",
    price: 799,
    originalPrice: 999,
    discount: "20% OFF",
    rating: 4.6,
    reviewsCount: 2840,
    tag: "Bestseller",
    image: "https://images.unsplash.com/photo-1591360236480-4ed861025fa1?auto=format&fit=crop&w=600&q=80",
    description: "Feathery soft full lash fringe with intense black pigment that stays up to 36 hours.",
    stockQuantity: 75
  },
  {
    id: "prod-9",
    name: "Ceramide & Vitamin C Brightening Gel Cream",
    brand: "Laneige",
    category: "skincare",
    price: 1850,
    originalPrice: 2150,
    discount: "14% OFF",
    rating: 4.7,
    reviewsCount: 1120,
    tag: "Recommended",
    image: "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80",
    description: "Ultra-hydrating gel cream formulated with micro-hyaluronic acid and brightening vitamin C.",
    stockQuantity: 55
  },
  {
    id: "prod-10",
    name: "On-the-Go Nude Mini Lipstick Trio",
    brand: "Nykaa Cosmetics",
    category: "makeup",
    price: 899,
    originalPrice: 1299,
    discount: "31% OFF",
    rating: 4.6,
    reviewsCount: 3100,
    tag: "Trending",
    image: "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=600&q=80",
    description: "Trio of universal nude shades in rich satin-matte finish, travel-friendly packaging.",
    stockQuantity: 90
  },
  {
    id: "prod-11",
    name: "Rosemary & Biotin Hair Strengthening Oil",
    brand: "Forest Essentials",
    category: "haircare",
    price: 1450,
    originalPrice: 1750,
    discount: "17% OFF",
    rating: 4.9,
    reviewsCount: 1980,
    tag: "Bestseller",
    image: "https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?auto=format&fit=crop&w=600&q=80",
    description: "Herbal scalp stimulating infusion powered by rosemary leaf extract, bhringraj, and biotin.",
    stockQuantity: 60
  },
  {
    id: "prod-12",
    name: "Dewy Ultra-Light Sunscreen Gel SPF 50+ PA++++",
    brand: "Dot & Key",
    category: "skincare",
    price: 495,
    originalPrice: 595,
    discount: "17% OFF",
    rating: 4.7,
    reviewsCount: 4720,
    tag: "Trending",
    image: "https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=600&q=80",
    description: "Zero white-cast, water-light broad spectrum sunscreen gel infused with cica and hyaluronic acid.",
    stockQuantity: 110
  },
  {
    id: "prod-13",
    name: "Whipped Shea & Rosewater Body Butter",
    brand: "The Body Shop",
    category: "bath-and-body",
    price: 1195,
    originalPrice: 1495,
    discount: "20% OFF",
    rating: 4.8,
    reviewsCount: 920,
    tag: "New Arrival",
    image: "https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=600&q=80",
    description: "96-hour moisture-rich whipped body butter infused with community-fair-trade shea butter and rose extract.",
    stockQuantity: 70
  },
  {
    id: "prod-14",
    name: "Rose Quartz Gua Sha & Pro Makeup Brush Set",
    brand: "Glow Studio Tools",
    category: "beauty-tools",
    price: 1299,
    originalPrice: 1699,
    discount: "24% OFF",
    rating: 4.8,
    reviewsCount: 530,
    tag: "New Arrival",
    image: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80",
    description: "Sculpting natural rose quartz facial roller & ultra-soft vegan synthetic blending brush kit.",
    stockQuantity: 50
  },
  {
    id: "prod-15",
    name: "Peptide & Honey Overnight Lip & Hand Repair Duo",
    brand: "Plum Goodness",
    category: "personal-care",
    price: 599,
    originalPrice: 799,
    discount: "25% OFF",
    rating: 4.7,
    reviewsCount: 640,
    tag: "New Arrival",
    image: "https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80",
    description: "Nourishing daily personal care kit with shea hand cream and restorative peptide lip treatment.",
    stockQuantity: 85
  }
];

let productsData = [...fallbackProductsData];
let categoriesData = [...fallbackCategoriesData];
window.productsData = productsData;
window.categoriesData = categoriesData;
window.backendConnected = false;

async function fetchCatalogCategories() {
  try {
    const cats = await window.ApiClient.getCategories();
    if (Array.isArray(cats) && cats.length) {
      categoriesData = cats;
      window.categoriesData = cats;
      return cats;
    }
  } catch {}
  return categoriesData;
}

async function fetchCatalogProducts(category = 'all', search = '') {
  const statusEl = document.getElementById('backendStatusPill');
  try {
    const serverProducts = await window.ApiClient.getProducts(category, search);
    if (Array.isArray(serverProducts)) {
      if (category === 'all' && !search) {
        productsData = serverProducts;
        window.productsData = serverProducts;
      }
      window.backendConnected = true;
      if (statusEl) {
        statusEl.textContent = '● Live Store Connected';
        statusEl.classList.add('online');
      }
      return serverProducts;
    }
  } catch {
    window.backendConnected = false;
    if (statusEl) {
      statusEl.textContent = '○ Offline Mode';
      statusEl.classList.remove('online');
    }
  }

  let filtered = [...productsData];
  if (category && category !== 'all') {
    if (category === 'bestseller') {
      filtered = filtered.filter((p) => p.tag === 'Bestseller' || p.rating >= 4.8);
    } else if (category === 'fragrance' || category === 'fragrances') {
      filtered = filtered.filter((p) => p.category === 'fragrance' || p.category === 'fragrances');
    } else if (category === 'beauty-tools' || category === 'beauty-accessories') {
      filtered = filtered.filter((p) => p.category === 'beauty-tools' || p.category === 'beauty-accessories');
    } else {
      filtered = filtered.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }
  }
  if (search && search.trim()) {
    const kw = search.trim().toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(kw) ||
        p.brand.toLowerCase().includes(kw) ||
        p.category.toLowerCase().includes(kw) ||
        (p.description && p.description.toLowerCase().includes(kw))
    );
  }
  return filtered;
}

window.fetchCatalogCategories = fetchCatalogCategories;
window.fetchCatalogProducts = fetchCatalogProducts;
