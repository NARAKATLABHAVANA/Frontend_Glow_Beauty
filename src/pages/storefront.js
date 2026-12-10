/**
 * Glow Beauty Store - Flipkart-Inspired Customer Storefront Controller
 * Light Beauty Theme (Rose Pink, Soft Pink, Lavender Blush, Warm Beige, White)
 */

const GUEST_WISHLIST_KEY = 'glow_beauty_wishlist';

let activeCategory = 'all';
let activeSearchQuery = '';
let activeBrandFilter = 'all';
let activeMinRating = 0;
let activeMaxPrice = 0;
let activeSortOrder = 'featured';
let currentRenderedProducts = [];
let wishlistProductIds = new Set();
let authModalOpenFn = null;
let openAccountModalFn = null;
let openOrderOtpModalFn = null;

async function startStorefrontApp() {
  initCategoryFilters();
  initAdvancedFilters();
  initSearchWithSuggestions();
  initCartDrawer();
  initWishlistDrawer();
  initAuthModal();
  initOrderConfirmationModal();
  initAccountModal();
  initProductDetailModal();
  initMobileNav();
  initNewsletter();

  if (window.AddressBook) {
    window.AddressBook.init();
  }

  await loadPublicSettings();
  await verifySavedSession();
  await loadAndRenderCategories();
  await loadAndRenderProducts();
  await loadWishlist();

  if (window.CartManager) {
    await window.CartManager.loadFromBackend();
  }
  if (window.AddressBook) {
    await window.AddressBook.loadAddresses();
  }

  checkResetTokenInUrl();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startStorefrontApp);
} else {
  startStorefrontApp();
}

async function loadPublicSettings() {
  try {
    const settings = await window.ApiClient.getPublicSettings();
    const bannerEl = document.getElementById('announcementBannerText');
    if (bannerEl && settings.announcementText) {
      bannerEl.textContent = settings.announcementText;
    }
  } catch {}
}

/* ==========================================================================
   Toast Notifications
   ========================================================================== */
window.showToast = function (message, type = 'success') {
  let toastContainer = document.getElementById('toastContainer');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toastContainer';
    toastContainer.className = 'toast-container';
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.className = `toast-message toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${type === 'error' ? '⚠️' : '✨'}</span>
    <span class="toast-text">${message}</span>
  `;

  toastContainer.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('visible'));

  setTimeout(() => {
    toast.classList.remove('visible');
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }, 3600);
};

/* ==========================================================================
   Header Authentication State
   ========================================================================== */
window.updateAuthHeaderUI = function () {
  const user = window.ApiClient ? window.ApiClient.getUser() : null;
  const isLoggedIn = Boolean(user && window.ApiClient.isAuthenticated());

  const guestDesktop = document.getElementById('guestAuthControls');
  const userDesktop = document.getElementById('userAccountControls');
  const greetingEl = document.getElementById('userGreetingText');

  const guestMobile = document.getElementById('mobileGuestAuthControls');
  const userMobile = document.getElementById('mobileUserAccountControls');
  const mobileGreetingEl = document.getElementById('mobileUserGreetingText');

  if (isLoggedIn) {
    const firstName = (user.fullName || user.email || 'Beauty').split(' ')[0];
    guestDesktop?.classList.add('hidden');
    userDesktop?.classList.remove('hidden');
    if (greetingEl) greetingEl.textContent = `Hi, ${firstName}`;

    guestMobile?.classList.add('hidden');
    userMobile?.classList.remove('hidden');
    if (mobileGreetingEl) mobileGreetingEl.textContent = `Signed in as ${firstName}`;
  } else {
    guestDesktop?.classList.remove('hidden');
    userDesktop?.classList.add('hidden');

    guestMobile?.classList.remove('hidden');
    userMobile?.classList.add('hidden');
  }
};

async function verifySavedSession() {
  window.updateAuthHeaderUI();
  if (!window.ApiClient || !window.ApiClient.isAuthenticated()) return;

  try {
    const profile = await window.ApiClient.getMe();
    window.ApiClient.setSession(window.ApiClient.getToken(), profile);
    window.updateAuthHeaderUI();
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      window.ApiClient.clearSession();
      window.updateAuthHeaderUI();
    }
  }
}

/* ==========================================================================
   Categories Strip & Tabs (All 7 Beauty Categories)
   ========================================================================== */
async function loadAndRenderCategories() {
  const cats = await window.fetchCatalogCategories();

  const strip = document.getElementById('topCategoryNav');
  if (strip) {
    strip.innerHTML =
      `<button type="button" class="cat-nav-item active" data-cat="all" onclick="applyFilters('all')">All Beauty</button>` +
      cats
        .map(
          (c) =>
            `<button type="button" class="cat-nav-item" data-cat="${c.slug}" onclick="applyFilters('${c.slug}')">${c.icon || '✨'} ${c.name}</button>`
        )
        .join('') +
      `<button type="button" class="cat-nav-item" data-cat="bestseller" onclick="applyFilters('bestseller')">👑 Bestsellers</button>`;
  }

  const grid = document.getElementById('categoriesGrid');
  if (grid) {
    grid.innerHTML = cats
      .map(
        (c) => `
      <div class="category-card" onclick="applyFilters('${c.slug}')">
        <div class="category-icon-wrapper">${c.icon || '✨'}</div>
        <h3 class="category-name">${c.name}</h3>
        <span class="category-count">${c.productCount != null ? c.productCount + ' Products' : (c.description || '')}</span>
      </div>
    `
      )
      .join('');
  }

  const filterTabs = document.getElementById('catalogFilterTabs');
  if (filterTabs) {
    filterTabs.innerHTML =
      `<button class="filter-tab active" data-filter="all" role="tab">All Products</button>` +
      cats
        .map(
          (c) => `<button class="filter-tab" data-filter="${c.slug}" role="tab">${c.name}</button>`
        )
        .join('') +
      `<button class="filter-tab" data-filter="bestseller" role="tab">Bestsellers</button>`;
    initCategoryFilters();
  }
}

/* ==========================================================================
   Homepage Merchandising Shelves & Product Catalog
   ========================================================================== */
async function loadAndRenderProducts() {
  const items = await window.fetchCatalogProducts(activeCategory, activeSearchQuery);
  const allProducts = window.productsData || [];
  populateBrandFilter(allProducts);
  renderHomepageShelves(allProducts);

  let filtered = [...items];
  if (activeBrandFilter && activeBrandFilter !== 'all') {
    filtered = filtered.filter((p) => p.brand === activeBrandFilter);
  }
  if (activeMinRating > 0) {
    filtered = filtered.filter((p) => Number(p.rating) >= activeMinRating);
  }
  if (activeMaxPrice > 0) {
    filtered = filtered.filter((p) => Number(p.price) <= activeMaxPrice);
  }

  filtered = sortProducts(filtered, activeSortOrder);
  currentRenderedProducts = filtered;
  renderProducts(filtered);
}

function renderHomepageShelves(allItems) {
  const trending = allItems.filter((p) => p.tag === 'Trending' || p.reviewsCount >= 2500).slice(0, 4);
  const bestsellers = allItems.filter((p) => p.tag === 'Bestseller' || p.rating >= 4.8).slice(0, 4);
  const newArrivals = allItems.filter((p) => p.tag === 'New Arrival' || p.tag === 'New Launch').slice(0, 4);
  const recommended = allItems.filter((p) => p.tag === 'Recommended' || getDiscountPercent(p) >= 20).slice(0, 4);

  renderShelfGrid('trendingProductsGrid', trending.length ? trending : allItems.slice(0, 4));
  renderShelfGrid('bestSellersGrid', bestsellers.length ? bestsellers : allItems.slice(0, 4));
  renderShelfGrid('newArrivalsGrid', newArrivals.length ? newArrivals : allItems.slice(-4));
  renderShelfGrid('recommendedProductsGrid', recommended.length ? recommended : allItems.slice(2, 6));
}

function renderShelfGrid(containerId, items) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = items.map((p) => buildProductCardHtml(p)).join('');
}

function populateBrandFilter(allItems) {
  const brandSelect = document.getElementById('brandFilterSelect');
  if (!brandSelect) return;

  const existingValue = brandSelect.value || 'all';
  const brands = Array.from(new Set(allItems.map((p) => p.brand))).sort();

  brandSelect.innerHTML =
    '<option value="all">All Brands</option>' +
    brands.map((b) => `<option value="${b}">${b}</option>`).join('');

  brandSelect.value = brands.includes(existingValue) ? existingValue : 'all';
}

function sortProducts(list, sortKey) {
  const copy = [...list];
  switch (sortKey) {
    case 'price-asc': return copy.sort((a, b) => a.price - b.price);
    case 'price-desc': return copy.sort((a, b) => b.price - a.price);
    case 'rating-desc': return copy.sort((a, b) => b.rating - a.rating);
    case 'discount-desc': return copy.sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a));
    default: return copy;
  }
}

function getDiscountPercent(product) {
  if (!product.originalPrice || product.originalPrice <= product.price) return 0;
  return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
}

function buildProductCardHtml(product) {
  const isWishlisted = wishlistProductIds.has(product.id);
  const discountPct = getDiscountPercent(product);
  const outOfStock = product.stockQuantity != null && product.stockQuantity <= 0;

  return `
    <article class="product-card" data-id="${product.id}" data-category="${product.category}">
      <div class="product-img-wrapper" onclick="openProductDetail('${product.id}')" style="cursor:pointer;">
        ${product.tag ? `<span class="product-tag">${product.tag}</span>` : ''}
        ${product.discount ? `<span class="product-discount-badge">${product.discount}</span>` : ''}
        <img
          src="${product.image}"
          alt="${product.name}"
          class="product-img"
          loading="lazy"
          onerror="this.src='https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=600&q=80'"
        />
        <button
          type="button"
          class="wishlist-btn ${isWishlisted ? 'active' : ''}"
          title="${isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}"
          onclick="event.stopPropagation(); toggleWishlist('${product.id}')"
          aria-label="Wishlist"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="${isWishlisted ? '#e83a73' : 'none'}" stroke="currentColor" stroke-width="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
        </button>
      </div>

      <div class="product-details">
        <span class="product-brand">${product.brand}</span>
        <h3 class="product-title" title="${product.name}" onclick="openProductDetail('${product.id}')" style="cursor:pointer;">${product.name}</h3>

        <div class="product-rating-row">
          <span class="fk-rating-pill">${product.rating} ★</span>
          <span class="reviews-count">(${Number(product.reviewsCount).toLocaleString('en-IN')})</span>
        </div>

        <div class="product-price-row">
          <span class="current-price">₹${Number(product.price).toLocaleString('en-IN')}</span>
          ${product.originalPrice ? `<span class="original-price">₹${Number(product.originalPrice).toLocaleString('en-IN')}</span>` : ''}
          ${discountPct > 0 ? `<span class="fk-discount-pct">${discountPct}% off</span>` : ''}
        </div>

        <button
          type="button"
          class="btn-add-cart"
          ${outOfStock ? 'disabled' : ''}
          onclick="CartManager.addItem('${product.id}')"
        >
          ${outOfStock ? 'Out of Stock' : 'Add to Bag'}
        </button>
      </div>
    </article>
  `;
}

function renderProducts(items) {
  const grid = document.getElementById('productsGrid');
  const countEl = document.getElementById('productsCount');
  if (!grid) return;

  if (countEl) countEl.textContent = `Showing ${items.length} products`;

  if (items.length === 0) {
    grid.innerHTML = `
      <div class="no-products-state">
        <div class="empty-icon">💄</div>
        <h3>No matching products found</h3>
        <p>Try searching for different keywords or clearing your active filters.</p>
        <button class="btn-secondary" onclick="resetFilters()">View All Products</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = items.map((p) => buildProductCardHtml(p)).join('');
}

function initCategoryFilters() {
  document.querySelectorAll('.filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => applyFilters(tab.dataset.filter));
  });
}

function initAdvancedFilters() {
  document.getElementById('brandFilterSelect')?.addEventListener('change', (e) => {
    activeBrandFilter = e.target.value;
    loadAndRenderProducts();
  });
  document.getElementById('ratingFilterSelect')?.addEventListener('change', (e) => {
    activeMinRating = Number(e.target.value || 0);
    loadAndRenderProducts();
  });
  document.getElementById('priceFilterSelect')?.addEventListener('change', (e) => {
    activeMaxPrice = Number(e.target.value || 0);
    loadAndRenderProducts();
  });
  document.getElementById('productSortSelect')?.addEventListener('change', (e) => {
    activeSortOrder = e.target.value;
    loadAndRenderProducts();
  });
}

window.applyFilters = async function (category) {
  activeCategory = category || 'all';
  document.querySelectorAll('.filter-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.filter === activeCategory);
  });
  document.querySelectorAll('.cat-nav-item').forEach((c) => {
    c.classList.toggle('active', c.dataset.cat === activeCategory);
  });

  await loadAndRenderProducts();

  const productsEl = document.getElementById('products');
  if (productsEl && category !== 'all') {
    productsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

window.resetFilters = async function () {
  const searchInput = document.getElementById('navbarSearch');
  const mobileSearch = document.getElementById('mobileSearchInput');
  if (searchInput) searchInput.value = '';
  if (mobileSearch) mobileSearch.value = '';
  ['brandFilterSelect', 'ratingFilterSelect', 'priceFilterSelect', 'productSortSelect'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.selectedIndex = 0;
  });
  activeSearchQuery = '';
  activeBrandFilter = 'all';
  activeMinRating = 0;
  activeMaxPrice = 0;
  activeSortOrder = 'featured';
  await window.applyFilters('all');
};

/* ==========================================================================
   Search Bar with Live Search Suggestions Dropdown
   ========================================================================== */
function initSearchWithSuggestions() {
  const desktopInput = document.getElementById('navbarSearch');
  const mobileInput = document.getElementById('mobileSearchInput');
  const suggestionsBox = document.getElementById('searchSuggestionsBox');
  const searchInputs = [desktopInput, mobileInput].filter(Boolean);
  if (!searchInputs.length) return;

  let debounceTimer = null;

  const renderSuggestions = (query) => {
    if (!suggestionsBox) return;
    const q = query.trim().toLowerCase();
    if (q.length < 2) {
      suggestionsBox.classList.add('hidden');
      suggestionsBox.innerHTML = '';
      return;
    }

    const matches = (window.productsData || [])
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .slice(0, 6);

    if (!matches.length) {
      suggestionsBox.innerHTML = `<div class="suggestion-empty">No suggestions for "${query}"</div>`;
      suggestionsBox.classList.remove('hidden');
      return;
    }

    suggestionsBox.innerHTML = matches
      .map(
        (p) => `
      <button type="button" class="suggestion-item" data-id="${p.id}">
        <img src="${p.image}" alt="${p.name}" class="suggestion-thumb" />
        <div class="suggestion-meta">
          <div class="suggestion-title">${p.name}</div>
          <div class="suggestion-sub">${p.brand} • in ${p.category} • ₹${p.price.toLocaleString('en-IN')}</div>
        </div>
      </button>
    `
      )
      .join('');

    suggestionsBox.querySelectorAll('.suggestion-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        suggestionsBox.classList.add('hidden');
        window.openProductDetail(btn.dataset.id);
      });
    });

    suggestionsBox.classList.remove('hidden');
  };

  searchInputs.forEach((input) => {
    input.addEventListener('input', (e) => {
      activeSearchQuery = e.target.value;
      searchInputs.forEach((other) => {
        if (other !== input) other.value = activeSearchQuery;
      });
      if (input === desktopInput) {
        renderSuggestions(activeSearchQuery);
      }
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        loadAndRenderProducts();
      }, 180);
    });

    input.addEventListener('focus', () => {
      if (input === desktopInput && input.value.trim().length >= 2) {
        renderSuggestions(input.value);
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (suggestionsBox && !e.target.closest('.search-container')) {
      suggestionsBox.classList.add('hidden');
    }
  });
}

/* ==========================================================================
   Wishlist Persistence & Drawer
   ========================================================================== */
async function loadWishlist() {
  if (window.ApiClient && window.ApiClient.isAuthenticated()) {
    try {
      const list = await window.ApiClient.getWishlist();
      wishlistProductIds = new Set(list.map((p) => p.id));
      updateWishlistUI();
      renderProducts(currentRenderedProducts);
      renderHomepageShelves(window.productsData || []);
      return;
    } catch {}
  }

  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    const ids = raw ? JSON.parse(raw) : [];
    wishlistProductIds = new Set(Array.isArray(ids) ? ids : []);
  } catch {
    wishlistProductIds = new Set();
  }
  updateWishlistUI();
  renderProducts(currentRenderedProducts);
  renderHomepageShelves(window.productsData || []);
}

function saveGuestWishlist() {
  try {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(Array.from(wishlistProductIds)));
  } catch {}
}

window.toggleWishlist = async function (productId) {
  const wasSaved = wishlistProductIds.has(productId);

  if (window.ApiClient && window.ApiClient.isAuthenticated()) {
    try {
      const updated = wasSaved
        ? await window.ApiClient.removeFromWishlist(productId)
        : await window.ApiClient.addToWishlist(productId);
      wishlistProductIds = new Set(updated.map((p) => p.id));
    } catch (err) {
      window.showToast(err.message || 'Could not update wishlist.', 'error');
      return;
    }
  } else {
    if (wasSaved) wishlistProductIds.delete(productId);
    else wishlistProductIds.add(productId);
    saveGuestWishlist();
  }

  updateWishlistUI();
  renderProducts(currentRenderedProducts);
  renderHomepageShelves(window.productsData || []);
  window.showToast(wasSaved ? 'Removed from Wishlist.' : 'Saved to your Wishlist!');
};

function updateWishlistUI() {
  const count = wishlistProductIds.size;
  document.querySelectorAll('.wishlist-badge').forEach((badge) => {
    badge.textContent = count;
    badge.classList.toggle('hidden', count <= 0);
  });

  const container = document.getElementById('wishlistDrawerItems');
  if (!container) return;

  const savedProducts = (window.productsData || []).filter((p) => wishlistProductIds.has(p.id));
  if (!savedProducts.length) {
    container.innerHTML = `
      <div class="cart-empty-state" style="display:flex;">
        <div class="empty-bag-icon">💖</div>
        <h4>Your Wishlist is Empty</h4>
        <p>Tap the heart icon on any product to save your favorites here.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = savedProducts
    .map(
      (p) => `
    <div class="cart-item">
      <img src="${p.image}" alt="${p.name}" class="cart-item-img" />
      <div class="cart-item-info">
        <span class="cart-item-brand">${p.brand}</span>
        <h4 class="cart-item-name">${p.name}</h4>
        <div class="cart-item-price-row">
          <span class="cart-item-price">₹${Number(p.price).toLocaleString('en-IN')}</span>
          ${p.originalPrice ? `<span class="cart-item-original">₹${Number(p.originalPrice).toLocaleString('en-IN')}</span>` : ''}
        </div>
        <div class="cart-item-actions">
          <button type="button" class="btn-inline-add-addr" onclick="CartManager.addItem('${p.id}')">Move to Bag</button>
          <button type="button" class="remove-btn" onclick="toggleWishlist('${p.id}')">Remove</button>
        </div>
      </div>
    </div>
  `
    )
    .join('');
}

function initWishlistDrawer() {
  const triggers = document.querySelectorAll('.wishlist-trigger-btn');
  const drawer = document.getElementById('wishlistDrawer');
  const overlay = document.getElementById('wishlistOverlay');
  const closeBtn = document.getElementById('closeWishlistDrawer');

  const open = () => {
    if (drawer && overlay) {
      updateWishlistUI();
      drawer.classList.add('open');
      overlay.classList.add('open');
      document.body.classList.add('modal-open');
    }
  };
  const close = () => {
    if (drawer && overlay) {
      drawer.classList.remove('open');
      overlay.classList.remove('open');
      document.body.classList.remove('modal-open');
    }
  };

  triggers.forEach((b) => b.addEventListener('click', open));
  closeBtn?.addEventListener('click', close);
  overlay?.addEventListener('click', close);
}

/* ==========================================================================
   Product Details & Customer Reviews Modal
   ========================================================================== */
function initProductDetailModal() {
  const modal = document.getElementById('productDetailModal');
  const overlay = document.getElementById('productDetailOverlay');
  const closeBtn = document.getElementById('closeProductDetailModal');

  const close = () => {
    modal?.classList.remove('open');
    overlay?.classList.remove('open');
    document.body.classList.remove('modal-open');
  };

  closeBtn?.addEventListener('click', close);
  overlay?.addEventListener('click', close);
}

window.openProductDetail = async function (productId) {
  const product = (window.productsData || []).find((p) => p.id === productId);
  const modal = document.getElementById('productDetailModal');
  const overlay = document.getElementById('productDetailOverlay');
  const body = document.getElementById('productDetailBody');
  if (!product || !modal || !overlay || !body) return;

  const isWishlisted = wishlistProductIds.has(product.id);
  const discountPct = getDiscountPercent(product);
  const inStock = product.stockQuantity == null || product.stockQuantity > 0;

  body.innerHTML = `
    <div class="product-detail-layout">
      <div class="product-detail-media">
        <img src="${product.image}" alt="${product.name}" class="product-detail-img" />
      </div>
      <div class="product-detail-info">
        <span class="product-brand">${product.brand}</span>
        <h2 class="product-detail-title">${product.name}</h2>
        <div class="product-rating-row" style="margin-bottom:14px;">
          <span class="fk-rating-pill">${product.rating} ★</span>
          <span class="reviews-count">${Number(product.reviewsCount).toLocaleString('en-IN')} Ratings &amp; Reviews</span>
          ${product.tag ? `<span class="address-type-badge type-home">${product.tag}</span>` : ''}
        </div>
        <div class="product-price-row" style="margin-bottom:14px;">
          <span class="current-price" style="font-size:1.65rem;">₹${Number(product.price).toLocaleString('en-IN')}</span>
          ${product.originalPrice ? `<span class="original-price" style="font-size:1rem;">₹${Number(product.originalPrice).toLocaleString('en-IN')}</span>` : ''}
          ${discountPct > 0 ? `<span class="fk-discount-pct" style="font-size:0.95rem;">${discountPct}% off</span>` : ''}
        </div>
        <p class="product-detail-desc">${product.description}</p>
        <div class="product-detail-perks">
          <span>${inStock ? '✓ In Stock &amp; Ready to Ship' : '✕ Currently Out of Stock'}</span>
          <span>✓ 100% Authentic Product</span>
          <span>✓ Free Delivery over ₹499</span>
        </div>
        <div class="product-detail-actions">
          <button type="button" class="btn-primary" ${!inStock ? 'disabled' : ''} onclick="CartManager.addItem('${product.id}')">Add to Bag</button>
          <button type="button" class="btn-secondary" onclick="toggleWishlist('${product.id}'); openProductDetail('${product.id}')">
            ${isWishlisted ? '♥ Wishlisted' : '♡ Save to Wishlist'}
          </button>
        </div>
      </div>
    </div>

    <div class="product-reviews-section">
      <h3>Ratings &amp; Customer Reviews</h3>
      <form id="productReviewForm" class="review-form">
        <div class="review-form-row">
          <select id="reviewRatingSelect" class="form-input" style="max-width:160px;">
            <option value="5">★★★★★ (5/5)</option>
            <option value="4">★★★★☆ (4/5)</option>
            <option value="3">★★★☆☆ (3/5)</option>
            <option value="2">★★☆☆☆ (2/5)</option>
            <option value="1">★☆☆☆☆ (1/5)</option>
          </select>
          <input type="text" id="reviewCommentInput" class="form-input" placeholder="Share your experience with this product..." required />
          <button type="submit" class="btn-primary" style="padding:10px 18px;">Submit Review</button>
        </div>
      </form>
      <div id="productReviewsList" class="reviews-list">
        <p class="muted-empty-text">Loading reviews...</p>
      </div>
    </div>
  `;

  modal.classList.add('open');
  overlay.classList.add('open');
  document.body.classList.add('modal-open');

  document.getElementById('productReviewForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!window.ApiClient.isAuthenticated()) {
      window.showToast('Please sign in to submit a review.', 'error');
      if (authModalOpenFn) authModalOpenFn('login');
      return;
    }

    const rating = Number(document.getElementById('reviewRatingSelect').value);
    const comment = document.getElementById('reviewCommentInput').value.trim();
    try {
      await window.ApiClient.addProductReview(productId, { rating, comment });
      window.showToast('Thank you! Your review has been published.');
      await loadAndRenderProducts();
      await renderProductReviews(productId);
      e.target.reset();
    } catch (err) {
      window.showToast(err.message || 'Could not submit review.', 'error');
    }
  });

  await renderProductReviews(productId);
};

async function renderProductReviews(productId) {
  const listEl = document.getElementById('productReviewsList');
  if (!listEl) return;

  try {
    const reviews = await window.ApiClient.getProductReviews(productId);
    if (!reviews.length) {
      listEl.innerHTML = '<p class="muted-empty-text">No written reviews yet. Be the first to review this product!</p>';
      return;
    }

    listEl.innerHTML = reviews
      .map(
        (r) => `
      <div class="review-card">
        <div class="review-card-top">
          <span class="fk-rating-pill">${r.rating} ★</span>
          <strong>${r.reviewerName}</strong>
          <span class="review-date">${new Date(r.createdAt).toLocaleDateString('en-IN')}</span>
        </div>
        <p class="review-comment">${r.comment}</p>
      </div>
    `
      )
      .join('');
  } catch {
    listEl.innerHTML = '<p class="muted-empty-text">Start the backend server to read and post live customer reviews.</p>';
  }
}

/* ==========================================================================
   Cart Drawer, Coupon Application & Checkout + Order OTP
   ========================================================================== */
function initCartDrawer() {
  const cartTriggerBtns = document.querySelectorAll('.cart-trigger-btn');
  const cartDrawer = document.getElementById('cartDrawer');
  const cartOverlay = document.getElementById('cartOverlay');
  const closeCartBtn = document.getElementById('closeCartDrawer');
  const continueShoppingBtn = document.getElementById('continueShoppingBtn');
  const checkoutBtn = document.getElementById('cartCheckoutBtn');
  const applyCouponBtn = document.getElementById('applyCouponBtn');
  const removeCouponBtn = document.getElementById('removeCouponBtn');

  function openCart() {
    if (cartDrawer && cartOverlay) {
      if (window.AddressBook) window.AddressBook.renderCheckoutAddresses();
      cartDrawer.classList.add('open');
      cartOverlay.classList.add('open');
      document.body.classList.add('modal-open');
    }
  }

  function closeCart() {
    if (cartDrawer && cartOverlay) {
      cartDrawer.classList.remove('open');
      cartOverlay.classList.remove('open');
      document.body.classList.remove('modal-open');
    }
  }

  cartTriggerBtns.forEach((btn) =>
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openCart();
    })
  );
  closeCartBtn?.addEventListener('click', closeCart);
  cartOverlay?.addEventListener('click', closeCart);
  continueShoppingBtn?.addEventListener('click', closeCart);

  applyCouponBtn?.addEventListener('click', async () => {
    const code = document.getElementById('checkoutCouponInput')?.value.trim();
    if (!code) {
      window.showToast('Enter a coupon code (e.g. GLOW20).', 'error');
      return;
    }
    try {
      const res = await window.CartManager.applyCouponCode(code);
      window.showToast(res.message);
    } catch (err) {
      window.showToast(err.message || 'Invalid coupon code.', 'error');
    }
  });

  removeCouponBtn?.addEventListener('click', () => {
    window.CartManager.clearCoupon();
    window.showToast('Coupon removed.');
  });

  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', async () => {
      const items = window.CartManager.getItems();
      if (items.length === 0) {
        window.showToast('Your bag is empty! Add products to proceed.', 'error');
        return;
      }

      if (!window.ApiClient.isAuthenticated()) {
        closeCart();
        window.showToast('Please sign in or register to place your order.', 'error');
        if (authModalOpenFn) authModalOpenFn('login');
        return;
      }

      const selectedAddress = window.AddressBook ? window.AddressBook.getSelectedCheckoutAddress() : null;
      if (!selectedAddress) {
        window.showToast('Please add or select a delivery address first.', 'error');
        if (window.AddressBook) window.AddressBook.openFormModal(null);
        return;
      }

      const mobileCheck = window.Validators.validateIndianMobile(selectedAddress.mobileNumber);
      const pinCheck = window.Validators.validatePinCode(selectedAddress.pinCode);
      if (!mobileCheck.valid || !pinCheck.valid) {
        window.showToast('Selected address has invalid mobile number or PIN code. Please edit it.', 'error');
        window.AddressBook.openFormModal(selectedAddress);
        return;
      }

      const origText = checkoutBtn.textContent;
      try {
        checkoutBtn.disabled = true;
        checkoutBtn.textContent = 'Placing Order...';
        const order = await window.ApiClient.checkout({
          addressId: selectedAddress.id,
          requireOtp: true,
          couponCode: window.CartManager.appliedCoupon ? window.CartManager.appliedCoupon.code : null
        });
        window.CartManager.clearCoupon();
        await window.CartManager.loadFromBackend();
        closeCart();
        if (openOrderOtpModalFn) openOrderOtpModalFn(order);
      } catch (err) {
        window.showToast(err.message || 'Checkout failed. Please try again.', 'error');
      } finally {
        checkoutBtn.disabled = false;
        checkoutBtn.textContent = origText;
      }
    });
  }
}

function initOrderConfirmationModal() {
  const modal = document.getElementById('orderConfirmModal');
  const overlay = document.getElementById('orderConfirmOverlay');
  const closeBtn = document.getElementById('closeOrderConfirmModal');
  const otpForm = document.getElementById('orderOtpForm');
  const otpInput = document.getElementById('orderOtpCodeInput');
  const resendBtn = document.getElementById('resendOrderOtpBtn');
  const cooldownEl = document.getElementById('orderOtpCooldownText');
  const receiptBox = document.getElementById('orderConfirmedReceipt');
  const alertBox = document.getElementById('orderConfirmAlert');
  const titleEl = document.getElementById('orderConfirmTitle');

  let activeOrder = null;
  let cooldownTimer = null;

  function setAlert(message, type = 'error') {
    if (!alertBox) return;
    if (!message) {
      alertBox.classList.add('hidden');
      alertBox.textContent = '';
      return;
    }
    alertBox.textContent = message;
    alertBox.className = `inline-alert alert-${type}`;
  }

  function startCooldown(seconds) {
    clearInterval(cooldownTimer);
    if (!resendBtn || !cooldownEl) return;
    let remaining = seconds;
    resendBtn.disabled = true;
    cooldownEl.textContent = `Resend available in ${remaining}s`;

    cooldownTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(cooldownTimer);
        resendBtn.disabled = false;
        cooldownEl.textContent = '';
      } else {
        cooldownEl.textContent = `Resend available in ${remaining}s`;
      }
    }, 1000);
  }

  function close() {
    clearInterval(cooldownTimer);
    modal?.classList.remove('open');
    overlay?.classList.remove('open');
    document.body.classList.remove('modal-open');
  }

  function showConfirmedReceipt(order) {
    if (titleEl) titleEl.textContent = 'Order Confirmed!';
    otpForm?.classList.add('hidden');
    if (receiptBox) {
      receiptBox.classList.remove('hidden');
      receiptBox.innerHTML = `
        <div class="order-receipt-card">
          <div class="receipt-check">✅</div>
          <h3>Thank You for Your Order!</h3>
          <p>Order <strong>#${order.orderNumber}</strong> is confirmed. A confirmation email has been sent to your registered email address.</p>
          <div class="receipt-summary-box">
            <div><strong>Recipient:</strong> ${order.deliveryRecipientName || ''} (${order.deliveryPhone || ''})</div>
            <div><strong>Deliver To:</strong> ${order.shippingAddress}</div>
            <div><strong>Items:</strong> ${order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}</div>
            ${order.couponDiscountAmount > 0 ? `<div><strong>Coupon (${order.couponCode}):</strong> -₹${order.couponDiscountAmount}</div>` : ''}
            <div><strong>Total Paid:</strong> ₹${order.totalAmount.toLocaleString('en-IN')} (${order.deliveryCharge === 0 ? 'Free Delivery' : 'Incl. ₹' + order.deliveryCharge + ' Delivery'})</div>
          </div>
          <button type="button" class="btn-primary" style="width:100%;justify-content:center;" id="viewOrderInHistoryBtn">
            Track Order in My Orders
          </button>
        </div>
      `;
      document.getElementById('viewOrderInHistoryBtn')?.addEventListener('click', () => {
        close();
        if (openAccountModalFn) openAccountModalFn('orders');
      });
    }
  }

  openOrderOtpModalFn = (order) => {
    activeOrder = order;
    setAlert('');
    if (otpInput) otpInput.value = '';
    if (titleEl) titleEl.textContent = 'Confirm Your Order';
    receiptBox?.classList.add('hidden');
    otpForm?.classList.remove('hidden');
    document.getElementById('pendingOrderNumberText').textContent = order.orderNumber;
    document.getElementById('pendingOrderTotalText').textContent = `₹${order.totalAmount.toLocaleString('en-IN')}`;
    startCooldown(60);

    modal?.classList.add('open');
    overlay?.classList.add('open');
    document.body.classList.add('modal-open');
  };
  window.openOrderOtpModal = openOrderOtpModalFn;

  otpInput?.addEventListener('input', () => {
    otpInput.value = window.Validators.sanitizeDigits(otpInput.value, 6);
  });

  otpForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeOrder) return;
    const otp = window.Validators.sanitizeDigits(otpInput.value, 6);
    if (otp.length !== 6) {
      setAlert('Please enter the 6-digit order confirmation OTP.');
      return;
    }

    const btn = document.getElementById('verifyOrderOtpBtn');
    try {
      btn.disabled = true;
      btn.textContent = 'Verifying OTP...';
      setAlert('');
      const confirmed = await window.ApiClient.verifyOrderOtp(activeOrder.id, otp);
      showConfirmedReceipt(confirmed);
      window.showToast(`Order #${confirmed.orderNumber} confirmed!`);
    } catch (err) {
      setAlert(err.message || 'Invalid OTP.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Verify OTP & Confirm Order';
    }
  });

  resendBtn?.addEventListener('click', async () => {
    if (!activeOrder) return;
    try {
      const res = await window.ApiClient.resendOrderOtp(activeOrder.id);
      setAlert(res.message, 'success');
      startCooldown(res.resendCooldownSeconds || 60);
    } catch (err) {
      setAlert(err.message || 'Could not resend order OTP.');
    }
  });

  closeBtn?.addEventListener('click', close);
  overlay?.addEventListener('click', close);
}

/* ==========================================================================
   Customer Auth Modal (Login, Register, Email OTP, Forgot & Reset Password)
   ========================================================================== */
function initAuthModal() {
  const authModal = document.getElementById('authModal');
  const authOverlay = document.getElementById('authOverlay');
  const closeAuthBtn = document.getElementById('closeAuthModal');
  const authTabsBar = document.getElementById('authTabsBar');
  const authAlertBox = document.getElementById('authAlertBox');

  const formLogin = document.getElementById('loginForm');
  const formOtpLogin = document.getElementById('otpLoginForm');
  const formRegister = document.getElementById('registerForm');
  const formVerifyOtp = document.getElementById('verifyOtpForm');
  const formForgot = document.getElementById('forgotPasswordForm');
  const formReset = document.getElementById('resetPasswordForm');

  const otpLoginEmailStep = document.getElementById('otpLoginEmailStep');
  const otpLoginCodeStep = document.getElementById('otpLoginCodeStep');
  const otpLoginEmailInput = document.getElementById('otpLoginEmail');
  const sendLoginOtpBtn = document.getElementById('sendLoginOtpBtn');
  const loginOtpCodeInput = document.getElementById('loginOtpCodeInput');
  const resendLoginOtpBtn = document.getElementById('resendLoginOtpBtn');
  const loginOtpCooldownText = document.getElementById('loginOtpCooldownText');

  const regPhoneInput = document.getElementById('regPhone');
  const verifyOtpInput = document.getElementById('verifyOtpCodeInput');
  const resendOtpBtn = document.getElementById('resendRegOtpBtn');
  const otpCooldownText = document.getElementById('regOtpCooldownText');

  let pendingVerificationEmail = '';
  let pendingOtpLoginEmail = '';
  let regOtpTimer = null;
  let loginOtpTimer = null;

  window.Validators.bindIndianMobileInput(regPhoneInput, document.getElementById('regPhoneError'));
  verifyOtpInput?.addEventListener('input', () => {
    verifyOtpInput.value = window.Validators.sanitizeDigits(verifyOtpInput.value, 6);
  });
  loginOtpCodeInput?.addEventListener('input', () => {
    loginOtpCodeInput.value = window.Validators.sanitizeDigits(loginOtpCodeInput.value, 6);
  });

  function setAuthAlert(message, type = 'error') {
    if (!authAlertBox) return;
    if (!message) {
      authAlertBox.classList.add('hidden');
      authAlertBox.textContent = '';
      return;
    }
    authAlertBox.textContent = message;
    authAlertBox.className = `inline-alert alert-${type}`;
  }

  function startRegOtpCooldown(seconds) {
    clearInterval(regOtpTimer);
    if (!resendOtpBtn || !otpCooldownText) return;
    let remaining = seconds;
    resendOtpBtn.disabled = true;
    otpCooldownText.textContent = `Resend in ${remaining}s`;

    regOtpTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(regOtpTimer);
        resendOtpBtn.disabled = false;
        otpCooldownText.textContent = '';
      } else {
        otpCooldownText.textContent = `Resend in ${remaining}s`;
      }
    }, 1000);
  }

  function startLoginOtpCooldown(seconds) {
    clearInterval(loginOtpTimer);
    if (!resendLoginOtpBtn || !loginOtpCooldownText) return;
    let remaining = seconds;
    resendLoginOtpBtn.disabled = true;
    loginOtpCooldownText.textContent = `Resend in ${remaining}s`;

    loginOtpTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(loginOtpTimer);
        resendLoginOtpBtn.disabled = false;
        loginOtpCooldownText.textContent = '';
      } else {
        loginOtpCooldownText.textContent = `Resend in ${remaining}s`;
      }
    }, 1000);
  }

  function resetOtpLoginSteps() {
    clearInterval(loginOtpTimer);
    pendingOtpLoginEmail = '';
    otpLoginEmailStep?.classList.remove('hidden');
    otpLoginCodeStep?.classList.add('hidden');
    if (loginOtpCodeInput) loginOtpCodeInput.value = '';
    if (loginOtpCooldownText) loginOtpCooldownText.textContent = '';
  }

  function showAuthView(view) {
    setAuthAlert('');
    [formLogin, formOtpLogin, formRegister, formVerifyOtp, formForgot, formReset].forEach((f) => f?.classList.add('hidden'));

    const showTabs = view === 'login' || view === 'otp-login' || view === 'register';
    authTabsBar?.classList.toggle('hidden', !showTabs);
    document.getElementById('authTabLogin')?.classList.toggle('active', view === 'login');
    document.getElementById('authTabOtpLogin')?.classList.toggle('active', view === 'otp-login');
    document.getElementById('authTabRegister')?.classList.toggle('active', view === 'register');

    if (view === 'login') formLogin?.classList.remove('hidden');
    if (view === 'otp-login') {
      resetOtpLoginSteps();
      formOtpLogin?.classList.remove('hidden');
    }
    if (view === 'register') formRegister?.classList.remove('hidden');
    if (view === 'otp') formVerifyOtp?.classList.remove('hidden');
    if (view === 'forgot') formForgot?.classList.remove('hidden');
    if (view === 'reset') formReset?.classList.remove('hidden');
  }

  function openAuth(view = 'login') {
    if (!authModal || !authOverlay) return;
    showAuthView(view);
    authModal.classList.add('open');
    authOverlay.classList.add('open');
    document.body.classList.add('modal-open');
  }

  authModalOpenFn = openAuth;
  window.openAuthModal = openAuth;

  function closeAuth() {
    clearInterval(regOtpTimer);
    clearInterval(loginOtpTimer);
    authModal?.classList.remove('open');
    authOverlay?.classList.remove('open');
    document.body.classList.remove('modal-open');
  }

  async function completeCustomerSignIn(res) {
    window.ApiClient.setSession(res.token, res.user);
    window.updateAuthHeaderUI();
    await window.CartManager.mergeGuestCartToBackend();
    await loadWishlist();
    if (window.AddressBook) await window.AddressBook.loadAddresses();
    closeAuth();
    window.showToast(res.message || `Welcome, ${res.user.fullName}!`);
    window.location.hash = '#home';
  }

  document.querySelectorAll('.open-login-btn').forEach((b) =>
    b.addEventListener('click', (e) => { e.preventDefault(); openAuth('login'); })
  );
  document.querySelectorAll('.open-register-btn').forEach((b) =>
    b.addEventListener('click', (e) => { e.preventDefault(); openAuth('register'); })
  );
  document.querySelectorAll('.logout-action-btn').forEach((b) =>
    b.addEventListener('click', async () => {
      window.ApiClient.clearSession();
      window.updateAuthHeaderUI();
      await window.CartManager.loadFromBackend();
      await loadWishlist();
      if (window.AddressBook) await window.AddressBook.loadAddresses();
      window.showToast('You have signed out.');
    })
  );

  document.getElementById('authTabLogin')?.addEventListener('click', () => showAuthView('login'));
  document.getElementById('authTabOtpLogin')?.addEventListener('click', () => showAuthView('otp-login'));
  document.getElementById('authTabRegister')?.addEventListener('click', () => showAuthView('register'));
  closeAuthBtn?.addEventListener('click', closeAuth);
  authOverlay?.addEventListener('click', closeAuth);

  document.getElementById('switchToOtpLoginLink')?.addEventListener('click', (e) => { e.preventDefault(); showAuthView('otp-login'); });
  document.getElementById('switchToPasswordLoginLink')?.addEventListener('click', (e) => { e.preventDefault(); showAuthView('login'); });
  document.getElementById('switchRegisterLink')?.addEventListener('click', (e) => { e.preventDefault(); showAuthView('register'); });
  document.getElementById('switchLoginLink')?.addEventListener('click', (e) => { e.preventDefault(); showAuthView('login'); });
  document.getElementById('openForgotPasswordLink')?.addEventListener('click', (e) => { e.preventDefault(); showAuthView('forgot'); });
  document.getElementById('backToLoginFromOtp')?.addEventListener('click', (e) => { e.preventDefault(); showAuthView('login'); });
  document.getElementById('backToLoginFromForgot')?.addEventListener('click', (e) => { e.preventDefault(); showAuthView('login'); });
  document.getElementById('backToLoginFromReset')?.addEventListener('click', (e) => { e.preventDefault(); showAuthView('login'); });

  formLogin?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const submitBtn = document.getElementById('loginSubmitBtn');

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing In...';
      setAuthAlert('');
      const res = await window.ApiClient.login({ email, password });
      formLogin.reset();
      await completeCustomerSignIn(res);
    } catch (err) {
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        pendingVerificationEmail = email.toLowerCase();
        document.getElementById('otpTargetEmailText').textContent = pendingVerificationEmail;
        showAuthView('otp');
        setAuthAlert(err.message, 'error');
        if (resendOtpBtn) resendOtpBtn.disabled = false;
      } else {
        setAuthAlert(err.message || 'Invalid email or password.');
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In with Password';
    }
  });

  async function triggerLoginOtpSend(targetEmail, buttonEl, defaultLabel) {
    try {
      if (buttonEl) {
        buttonEl.disabled = true;
        buttonEl.textContent = 'Sending OTP...';
      }
      setAuthAlert('');
      const res = await window.ApiClient.requestLoginOtp({ email: targetEmail });
      pendingOtpLoginEmail = res.email || targetEmail.toLowerCase();
      document.getElementById('otpLoginTargetEmailText').textContent = pendingOtpLoginEmail;
      otpLoginEmailStep?.classList.add('hidden');
      otpLoginCodeStep?.classList.remove('hidden');
      setAuthAlert(res.message, 'success');
      startLoginOtpCooldown(res.resendCooldownSeconds || 60);
    } catch (err) {
      if (buttonEl === resendLoginOtpBtn) resendLoginOtpBtn.disabled = false;
      setAuthAlert(err.message || 'Could not send login OTP.');
    } finally {
      if (buttonEl && buttonEl !== resendLoginOtpBtn) {
        buttonEl.disabled = false;
        buttonEl.textContent = defaultLabel;
      }
    }
  }

  sendLoginOtpBtn?.addEventListener('click', () => {
    const email = otpLoginEmailInput?.value.trim() || '';
    if (!email || !email.includes('@')) {
      setAuthAlert('Please enter a valid registered email address.');
      return;
    }
    triggerLoginOtpSend(email, sendLoginOtpBtn, 'Send Login OTP');
  });

  resendLoginOtpBtn?.addEventListener('click', () => {
    if (!pendingOtpLoginEmail) return;
    triggerLoginOtpSend(pendingOtpLoginEmail, resendLoginOtpBtn, 'Resend OTP');
  });

  document.getElementById('changeLoginOtpEmailBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    resetOtpLoginSteps();
    setAuthAlert('');
  });

  formOtpLogin?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pendingOtpLoginEmail) {
      const email = otpLoginEmailInput?.value.trim() || '';
      if (!email || !email.includes('@')) {
        setAuthAlert('Please enter your email and click Send Login OTP.');
        return;
      }
      await triggerLoginOtpSend(email, sendLoginOtpBtn, 'Send Login OTP');
      return;
    }

    const otp = window.Validators.sanitizeDigits(loginOtpCodeInput?.value || '', 6);
    if (otp.length !== 6) {
      setAuthAlert('Please enter the 6-digit login OTP.');
      return;
    }

    const submitBtn = document.getElementById('verifyLoginOtpBtn');
    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Verifying OTP...';
      setAuthAlert('');
      const res = await window.ApiClient.verifyLoginOtp({ email: pendingOtpLoginEmail, otp });
      formOtpLogin.reset();
      resetOtpLoginSteps();
      await completeCustomerSignIn(res);
    } catch (err) {
      setAuthAlert(err.message || 'Invalid or expired login OTP.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Verify OTP & Sign In';
    }
  });

  formRegister?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const phoneInput = regPhoneInput.value;
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('regConfirmPassword').value;
    const pwErrorEl = document.getElementById('regPasswordError');
    const submitBtn = document.getElementById('registerSubmitBtn');

    if (pwErrorEl) pwErrorEl.textContent = '';

    const phoneCheck = window.Validators.validateIndianMobile(phoneInput);
    if (!phoneCheck.valid) {
      document.getElementById('regPhoneError').textContent = phoneCheck.message;
      setAuthAlert(phoneCheck.message);
      return;
    }

    if (password.length < 6) {
      if (pwErrorEl) pwErrorEl.textContent = 'Password must be at least 6 characters.';
      setAuthAlert('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      if (pwErrorEl) pwErrorEl.textContent = 'Passwords do not match.';
      setAuthAlert('Password and confirm password do not match.');
      return;
    }

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating Account...';
      setAuthAlert('');
      const res = await window.ApiClient.register({
        fullName,
        email,
        phone: `+91${phoneCheck.value}`,
        password,
        confirmPassword
      });

      pendingVerificationEmail = res.email;
      document.getElementById('otpTargetEmailText').textContent = pendingVerificationEmail;
      formRegister.reset();
      document.getElementById('regPhoneError').textContent = '';
      showAuthView('otp');
      setAuthAlert(res.message, 'success');
      startRegOtpCooldown(res.resendCooldownSeconds || 60);
    } catch (err) {
      setAuthAlert(err.message || 'Registration failed.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Register & Send Email OTP';
    }
  });

  formVerifyOtp?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const otp = window.Validators.sanitizeDigits(verifyOtpInput.value, 6);
    if (otp.length !== 6) {
      setAuthAlert('Please enter the 6-digit verification OTP.');
      return;
    }

    const submitBtn = document.getElementById('verifyOtpSubmitBtn');
    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Verifying...';
      setAuthAlert('');
      const res = await window.ApiClient.verifyOtp({ email: pendingVerificationEmail, otp });
      verifyOtpInput.value = '';
      await completeCustomerSignIn(res);
    } catch (err) {
      setAuthAlert(err.message || 'Invalid or expired OTP.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Verify Email & Continue';
    }
  });

  resendOtpBtn?.addEventListener('click', async () => {
    if (!pendingVerificationEmail) return;
    try {
      resendOtpBtn.disabled = true;
      const res = await window.ApiClient.resendOtp({ email: pendingVerificationEmail });
      setAuthAlert(res.message, 'success');
      startRegOtpCooldown(res.resendCooldownSeconds || 60);
    } catch (err) {
      resendOtpBtn.disabled = false;
      setAuthAlert(err.message || 'Could not resend OTP.');
    }
  });

  formForgot?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmailInput').value.trim();
    const submitBtn = document.getElementById('forgotSubmitBtn');
    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending Link...';
      setAuthAlert('');
      const res = await window.ApiClient.forgotPassword({ email });
      setAuthAlert(res.message, 'success');
      formForgot.reset();
    } catch (err) {
      setAuthAlert(err.message || 'Could not send reset email.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Password Reset Link';
    }
  });

  formReset?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const token = document.getElementById('resetTokenInput').value.trim();
    const newPassword = document.getElementById('resetNewPassword').value;
    const confirmPassword = document.getElementById('resetConfirmPassword').value;
    const submitBtn = document.getElementById('resetSubmitBtn');

    if (newPassword !== confirmPassword) {
      setAuthAlert('New password and confirm password do not match.');
      return;
    }

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Updating...';
      setAuthAlert('');
      const res = await window.ApiClient.resetPassword({ token, newPassword, confirmPassword });
      formReset.reset();
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
      }
      showAuthView('login');
      setAuthAlert(res.message, 'success');
    } catch (err) {
      setAuthAlert(err.message || 'Password reset failed.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Update Password';
    }
  });
}

function checkResetTokenInUrl() {
  const params = new URLSearchParams(window.location.search);
  const resetToken = params.get('resetToken');
  if (resetToken && authModalOpenFn) {
    const tokenInput = document.getElementById('resetTokenInput');
    if (tokenInput) tokenInput.value = resetToken;
    authModalOpenFn('reset');
  }
}

/* ==========================================================================
   Account Hub Modal (Profile, Address Book, Orders & Tracking)
   ========================================================================== */
function initAccountModal() {
  const modal = document.getElementById('accountModal');
  const overlay = document.getElementById('accountOverlay');
  const closeBtn = document.getElementById('closeAccountModal');
  const tabBtns = document.querySelectorAll('.account-tab-btn');

  function closeAccount() {
    modal?.classList.remove('open');
    overlay?.classList.remove('open');
    document.body.classList.remove('modal-open');
  }

  async function openAccount(tabName = 'profile') {
    if (!window.ApiClient.isAuthenticated()) {
      window.showToast('Please sign in to access your account.', 'error');
      if (authModalOpenFn) authModalOpenFn('login');
      return;
    }
    modal.classList.add('open');
    overlay.classList.add('open');
    document.body.classList.add('modal-open');
    await switchAccountTab(tabName);
  }

  openAccountModalFn = openAccount;

  async function switchAccountTab(tabName) {
    tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    document.querySelectorAll('.account-tab-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `accountPanel-${tabName}`);
    });

    if (tabName === 'profile') renderProfileTab();
    else if (tabName === 'addresses' && window.AddressBook) await window.AddressBook.loadAddresses();
    else if (tabName === 'orders') await renderOrdersTab();
  }

  tabBtns.forEach((btn) => btn.addEventListener('click', () => switchAccountTab(btn.dataset.tab)));

  document.querySelectorAll('.open-orders-btn').forEach((b) =>
    b.addEventListener('click', (e) => { e.preventDefault(); openAccount('orders'); })
  );
  document.querySelectorAll('.open-addresses-btn').forEach((b) =>
    b.addEventListener('click', (e) => { e.preventDefault(); openAccount('addresses'); })
  );
  document.querySelectorAll('.open-profile-btn').forEach((b) =>
    b.addEventListener('click', (e) => { e.preventDefault(); openAccount('profile'); })
  );

  closeBtn?.addEventListener('click', closeAccount);
  overlay?.addEventListener('click', closeAccount);
}

function renderProfileTab() {
  const container = document.getElementById('profileSummaryBox');
  if (!container) return;
  const user = window.ApiClient.getUser();
  if (!user) return;

  const addressCount = window.AddressBook ? window.AddressBook.addresses.length : 0;
  container.innerHTML = `
    <div class="profile-card">
      <div class="profile-avatar">${(user.fullName || 'G')[0].toUpperCase()}</div>
      <div class="profile-details">
        <h3>${user.fullName}</h3>
        <p>${user.email} ${user.emailVerified ? '• ✅ Verified' : ''}</p>
        <p class="profile-phone-pill">Mobile: ${user.phone}</p>
      </div>
    </div>
    <div class="profile-quick-stats">
      <div class="profile-stat-box"><strong>${addressCount}</strong><span>Saved Addresses</span></div>
      <div class="profile-stat-box"><strong>${wishlistProductIds.size}</strong><span>Wishlist Items</span></div>
      <div class="profile-stat-box"><strong>${user.role || 'CUSTOMER'}</strong><span>Account Role</span></div>
    </div>
  `;
}

async function renderOrdersTab() {
  const ordersListBody = document.getElementById('ordersListBody');
  if (!ordersListBody) return;
  ordersListBody.innerHTML = '<p style="text-align:center;" class="muted-empty-text">Loading your orders...</p>';

  try {
    const orders = await window.ApiClient.getOrders();
    if (!orders.length) {
      ordersListBody.innerHTML = '<p style="text-align:center;padding:24px 0;" class="muted-empty-text">You have not placed any orders yet.</p>';
      return;
    }

    ordersListBody.innerHTML = orders
      .map(
        (order) => `
      <div class="order-card">
        <div class="order-card-header">
          <span class="order-number">Order #${order.orderNumber}</span>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="order-status-badge">${order.status}</span>
            ${
              order.otpVerificationRequired
                ? `<button type="button" class="btn-inline-add-addr" onclick="triggerPendingOrderOtp(${order.id})">Verify OTP</button>`
                : ''
            }
          </div>
        </div>
        <div class="order-meta">
          Placed on ${new Date(order.createdAt).toLocaleString('en-IN')} • Payment: <strong>${order.paymentStatus}</strong><br>
          <strong>Deliver To:</strong> ${order.deliveryRecipientName || ''} (${order.deliveryPhone || ''}) — ${order.shippingAddress}
          ${order.trackingNumber ? `<br><strong>Tracking:</strong> ${order.courierName || 'Courier'} (${order.trackingNumber})` : ''}
        </div>
        <ul class="order-items-list">
          ${order.items.map((item) => `<li>${item.quantity}× ${item.productBrand} — ${item.productName} (₹${item.unitPrice.toLocaleString('en-IN')})</li>`).join('')}
        </ul>
        ${
          Array.isArray(order.trackingSteps)
            ? `<div class="order-tracking-timeline">
                ${order.trackingSteps
                  .map(
                    (step) => `
                  <div class="tracking-step ${step.completed ? 'completed' : ''} ${step.current ? 'current' : ''}">
                    <div class="tracking-dot">${step.completed ? '✓' : ''}</div>
                    <span class="tracking-label">${step.label}</span>
                  </div>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        <div class="order-price-breakdown">
          <span>Subtotal: ₹${(order.subtotalAmount ?? order.totalAmount).toLocaleString('en-IN')}</span>
          ${order.couponDiscountAmount > 0 ? `<span>Coupon (${order.couponCode}): -₹${order.couponDiscountAmount}</span>` : ''}
          <span>Delivery: ${order.deliveryCharge === 0 ? 'FREE' : '₹' + order.deliveryCharge}</span>
          <strong>Total Paid: ₹${order.totalAmount.toLocaleString('en-IN')}</strong>
        </div>
      </div>
    `
      )
      .join('');
  } catch (err) {
    ordersListBody.innerHTML = `<p style="text-align:center;color:#ef4444;">${err.message}</p>`;
  }
}

window.triggerPendingOrderOtp = async function (orderId) {
  try {
    const orders = await window.ApiClient.getOrders();
    const found = orders.find((o) => o.id === orderId);
    if (found && openOrderOtpModalFn) {
      document.getElementById('closeAccountModal')?.click();
      openOrderOtpModalFn(found);
    }
  } catch (err) {
    window.showToast(err.message || 'Could not load order.', 'error');
  }
};

/* ==========================================================================
   Mobile Navigation & Newsletter
   ========================================================================== */
function initMobileNav() {
  const hamburgerBtn = document.getElementById('hamburgerBtn');
  const mobileNavMenu = document.getElementById('mobileNavMenu');
  if (!hamburgerBtn || !mobileNavMenu) return;

  hamburgerBtn.addEventListener('click', () => {
    hamburgerBtn.classList.toggle('active');
    mobileNavMenu.classList.toggle('open');
  });

  document.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      hamburgerBtn.classList.remove('active');
      mobileNavMenu.classList.remove('open');
    });
  });
}

function initNewsletter() {
  document.getElementById('newsletterForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const emailInput = document.getElementById('newsletterEmail');
    if (!emailInput || !emailInput.value) return;

    try {
      const res = await window.ApiClient.subscribeNewsletter(emailInput.value.trim());
      window.showToast(res.message || 'Subscribed to Glow Beauty Club!');
      emailInput.value = '';
    } catch (err) {
      window.showToast(err.message || 'Could not subscribe right now.', 'error');
    }
  });
}
