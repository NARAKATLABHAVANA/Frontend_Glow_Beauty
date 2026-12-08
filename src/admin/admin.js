/**
 * ============================================================================
 * Glow Beauty Store - Dark Theme Administrator Command Center (admin.js)
 * Real DB-backed Dashboard, Analytics Charts, Products, Categories, Inventory,
 * Orders, Customers, Payments, Reviews, Coupons, Reports & Settings.
 * ============================================================================
 */

(function () {
  const DEFAULT_CATEGORIES = [
    { slug: 'makeup', name: 'Makeup', icon: '💄', description: 'Lips, Face & Eyes', active: true, displayOrder: 1, productCount: 0 },
    { slug: 'skincare', name: 'Skincare', icon: '🧴', description: 'Serums, SPF & Moisturizers', active: true, displayOrder: 2, productCount: 0 },
    { slug: 'haircare', name: 'Haircare', icon: '✨', description: 'Oils, Serums & Masks', active: true, displayOrder: 3, productCount: 0 },
    { slug: 'fragrances', name: 'Fragrances', icon: '🌸', description: 'Perfumes & Body Mists', active: true, displayOrder: 4, productCount: 0 },
    { slug: 'bath-and-body', name: 'Bath & Body', icon: '🛁', description: 'Body Washes & Scrubs', active: true, displayOrder: 5, productCount: 0 },
    { slug: 'beauty-tools', name: 'Beauty Tools', icon: '🖌️', description: 'Brushes, Rollers & Sponges', active: true, displayOrder: 6, productCount: 0 },
    { slug: 'personal-care', name: 'Personal Care', icon: '🧼', description: 'Daily Grooming & Care', active: true, displayOrder: 7, productCount: 0 },
  ];

  const adminState = {
    overview: null,
    analytics: null,
    products: [],
    categories: [...DEFAULT_CATEGORIES],
    orders: [],
    users: [],
    reviews: [],
    coupons: [],
    settings: null,
    editingProductId: null,
    editingCategorySlug: null,
    editingCouponId: null,
    activeSection: 'overview',
  };

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showAdminToast(message, isError = false) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast-message ${isError ? 'toast-error' : ''}`;
    toast.textContent = message;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('visible'));
    setTimeout(() => {
      toast.classList.remove('visible');
      setTimeout(() => toast.remove(), 260);
    }, 3000);
  }

  function formatDate(iso) {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function formatCurrency(num) {
    return `₹${Number(num || 0).toLocaleString('en-IN')}`;
  }

  function getStatusBadgeClass(status) {
    switch (status) {
      case 'DELIVERED':
      case 'PAID':
      case 'CONFIRMED':
        return 'badge-success';
      case 'PENDING_OTP':
      case 'PENDING':
      case 'PACKED':
      case 'RETURN_REQUESTED':
        return 'badge-warning';
      case 'SHIPPED':
      case 'OUT_FOR_DELIVERY':
        return 'badge-info';
      case 'CANCELLED':
      case 'RETURNED':
      case 'REFUNDED':
        return 'badge-danger';
      default:
        return 'badge-muted';
    }
  }

  // --------------------------------------------------------------------------
  // Authentication & Shell Initialization
  // --------------------------------------------------------------------------
  function showLoginView(message = '') {
    document.getElementById('adminLoginView')?.classList.remove('hidden');
    document.getElementById('adminDashboardView')?.classList.add('hidden');
    const alertBox = document.getElementById('adminLoginAlert');
    if (alertBox) {
      if (message) {
        alertBox.textContent = message;
        alertBox.className = 'inline-alert alert-error';
        alertBox.classList.remove('hidden');
      } else {
        alertBox.classList.add('hidden');
      }
    }
  }

  function showDashboardView(user) {
    document.getElementById('adminLoginView')?.classList.add('hidden');
    document.getElementById('adminDashboardView')?.classList.remove('hidden');
    const label = document.getElementById('adminUserLabel');
    if (label && user) {
      label.textContent = `${user.fullName} (ADMIN)`;
    }
  }

  async function initAdminSession() {
    const token = window.ApiClient.getAdminToken();
    const cachedUser = window.ApiClient.getAdminUser();

    if (!token || !cachedUser) {
      showLoginView();
      return;
    }

    try {
      const me = await window.ApiClient.adminGetMe();
      if (me.role !== 'ADMIN') {
        throw new Error('Unauthorized role.');
      }
      window.ApiClient.setAdminSession(token, me);
      showDashboardView(me);
      await loadAllDashboardData();
    } catch (_err) {
      window.ApiClient.clearAdminSession();
      showLoginView('Admin session expired. Please sign in again.');
    }
  }

  function handleAdminLogout() {
    window.ApiClient.clearAdminSession();
    showLoginView();
    showAdminToast('Signed out of Admin Portal.');
  }

  // --------------------------------------------------------------------------
  // Data Loading
  // --------------------------------------------------------------------------
  async function loadAllDashboardData() {
    await Promise.allSettled([
      loadOverviewAndAnalytics(),
      loadAdminCategories(),
      loadAdminProducts(),
      loadAdminOrders(),
      loadAdminUsers(),
      loadAdminReviews(),
      loadAdminCoupons(),
      loadAdminSettings(),
    ]);
  }

  async function loadOverviewAndAnalytics() {
    try {
      const [stats, analytics] = await Promise.all([
        window.ApiClient.adminOverview(),
        window.ApiClient.adminAnalytics(),
      ]);
      adminState.overview = stats;
      adminState.analytics = analytics;

      document.getElementById('statTotalUsers').textContent = stats.totalUsers;
      document.getElementById('statTotalProducts').textContent = stats.totalProducts;
      document.getElementById('statTotalOrders').textContent = stats.totalOrders;
      document.getElementById('statTotalRevenue').textContent = formatCurrency(stats.totalRevenue);
      document.getElementById('statPendingOrders').textContent = stats.pendingOrders;
      document.getElementById('statDeliveredOrders').textContent = stats.deliveredOrders;

      renderMonthlySalesChart(analytics.monthlySales || []);
      renderWeeklyOrdersChart(analytics.weeklyOrders || []);
      renderBestSellersOverview(analytics.bestSellingProducts || []);
      renderCategoryBreakdown(analytics.categoryBreakdown || []);
      renderRecentTransactions(analytics.recentTransactions || []);
      renderRecentCustomers(analytics.recentCustomers || []);
      renderReportsSection();
    } catch (err) {
      showAdminToast(err.message || 'Could not load dashboard metrics.', true);
    }
  }

  async function loadAdminCategories() {
    try {
      const cats = await window.ApiClient.adminListCategories();
      if (Array.isArray(cats) && cats.length) {
        adminState.categories = cats;
      }
    } catch {
      adminState.categories = [...DEFAULT_CATEGORIES];
    }
    populateProductCategoryDropdown();
    renderCategoriesTable();
  }

  async function loadAdminProducts() {
    try {
      adminState.products = await window.ApiClient.getProducts('all', '');
      renderProductsTable();
      renderInventoryTable();
    } catch (err) {
      showAdminToast(err.message || 'Failed to load products.', true);
    }
  }

  async function loadAdminOrders() {
    try {
      adminState.orders = await window.ApiClient.adminListOrders();
      renderOrdersTable();
      renderPaymentsSection();
      renderReportsSection();
    } catch (err) {
      showAdminToast(err.message || 'Failed to load orders.', true);
    }
  }

  async function loadAdminUsers(search = '') {
    try {
      adminState.users = await window.ApiClient.adminListUsers(search);
      renderUsersTable();
    } catch (err) {
      showAdminToast(err.message || 'Failed to load customers.', true);
    }
  }

  async function loadAdminReviews() {
    try {
      adminState.reviews = await window.ApiClient.adminListReviews();
      renderReviewsTable();
    } catch (err) {
      showAdminToast(err.message || 'Failed to load reviews.', true);
    }
  }

  async function loadAdminCoupons() {
    try {
      adminState.coupons = await window.ApiClient.adminListCoupons();
      renderCouponsTable();
    } catch (err) {
      showAdminToast(err.message || 'Failed to load coupons.', true);
    }
  }

  async function loadAdminSettings() {
    try {
      const s = await window.ApiClient.adminGetSettings();
      adminState.settings = s;
      const storeInput = document.getElementById('settingStoreName');
      const announceInput = document.getElementById('settingAnnouncement');
      if (storeInput) storeInput.value = s.storeName || '';
      if (announceInput) announceInput.value = s.announcementText || '';
      renderSystemConfigBox(s);
    } catch (err) {
      showAdminToast(err.message || 'Failed to load settings.', true);
    }
  }

  // --------------------------------------------------------------------------
  // SVG Charts & Overview Widgets (Real DB Data)
  // --------------------------------------------------------------------------
  function renderMonthlySalesChart(points) {
    const box = document.getElementById('monthlySalesChartBox');
    if (!box) return;
    if (!points.length) {
      box.innerHTML = '<p class="admin-card-sub">No monthly sales history yet.</p>';
      return;
    }

    const width = 560;
    const height = 220;
    const padX = 46;
    const padY = 26;
    const chartW = width - padX * 2;
    const chartH = height - padY * 2;
    const maxRev = Math.max(100, ...points.map((p) => Number(p.revenue || 0)));
    const barW = Math.max(24, Math.min(48, (chartW / points.length) * 0.56));

    const bars = points.map((p, idx) => {
      const step = chartW / points.length;
      const cx = padX + idx * step + step / 2;
      const rev = Number(p.revenue || 0);
      const barH = Math.max(4, Math.round((rev / maxRev) * chartH));
      const y = height - padY - barH;
      const x = cx - barW / 2;
      return `
        <g>
          <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="6" fill="#E83A73" opacity="0.9">
            <title>${esc(p.label)}: ${formatCurrency(rev)} (${p.orders} orders)</title>
          </rect>
          <text x="${cx}" y="${y - 6}" text-anchor="middle" fill="#F9FAFB" font-size="10" font-weight="600">
            ${rev > 0 ? '₹' + Math.round(rev / 100) / 10 + 'k' : '₹0'}
          </text>
          <text x="${cx}" y="${height - 8}" text-anchor="middle" fill="#9CA3AF" font-size="10">
            ${esc(p.label)}
          </text>
        </g>
      `;
    }).join('');

    box.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="220" role="img" aria-label="Monthly sales revenue chart">
        <line x1="${padX}" y1="${height - padY}" x2="${width - padX + 10}" y2="${height - padY}" stroke="#374151" stroke-width="1"/>
        ${bars}
      </svg>
    `;
  }

  function renderWeeklyOrdersChart(points) {
    const box = document.getElementById('weeklyOrdersChartBox');
    if (!box) return;
    if (!points.length) {
      box.innerHTML = '<p class="admin-card-sub">No weekly orders yet.</p>';
      return;
    }

    const width = 560;
    const height = 220;
    const padX = 42;
    const padY = 26;
    const chartW = width - padX * 2;
    const chartH = height - padY * 2;
    const maxOrders = Math.max(2, ...points.map((p) => Number(p.orders || 0)));

    const coords = points.map((p, idx) => {
      const x = padX + (idx / Math.max(1, points.length - 1)) * chartW;
      const ord = Number(p.orders || 0);
      const y = height - padY - (ord / maxOrders) * chartH;
      return { x, y, label: p.label, orders: ord, revenue: p.revenue };
    });

    const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPoints = `${padX},${height - padY} ${polyline} ${padX + chartW},${height - padY}`;

    const dots = coords.map((c) => `
      <g>
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#22C55E" stroke="#0B1220" stroke-width="2">
          <title>${esc(c.label)}: ${c.orders} orders (${formatCurrency(c.revenue)})</title>
        </circle>
        <text x="${c.x.toFixed(1)}" y="${(c.y - 10).toFixed(1)}" text-anchor="middle" fill="#F9FAFB" font-size="10" font-weight="600">
          ${c.orders}
        </text>
        <text x="${c.x.toFixed(1)}" y="${height - 8}" text-anchor="middle" fill="#9CA3AF" font-size="10">
          ${esc(c.label)}
        </text>
      </g>
    `).join('');

    box.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="220" role="img" aria-label="Weekly orders chart">
        <defs>
          <linearGradient id="weeklyFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#22C55E" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="#22C55E" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <polygon points="${areaPoints}" fill="url(#weeklyFill)" />
        <polyline points="${polyline}" fill="none" stroke="#22C55E" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        <line x1="${padX}" y1="${height - padY}" x2="${width - padX}" y2="${height - padY}" stroke="#374151" stroke-width="1"/>
        ${dots}
      </svg>
    `;
  }

  function renderBestSellersOverview(items) {
    const el = document.getElementById('bestSellersOverviewList');
    if (!el) return;
    if (!items.length) {
      el.innerHTML = '<p class="admin-card-sub">Best sellers will populate as confirmed orders accumulate.</p>';
      return;
    }
    el.innerHTML = items.map((item) => `
      <div class="analytics-list-row">
        <div>
          <strong>${esc(item.productName)}</strong>
          <div class="admin-card-sub">${esc(item.brand)} • ${item.unitsSold} units sold</div>
        </div>
        <strong style="color:var(--admin-success);">${formatCurrency(item.revenue)}</strong>
      </div>
    `).join('');
  }

  function renderCategoryBreakdown(items) {
    const el = document.getElementById('categoryBreakdownList');
    if (!el) return;
    if (!items.length) {
      el.innerHTML = '<p class="admin-card-sub">No category revenue recorded yet.</p>';
      return;
    }
    const maxRev = Math.max(1, ...items.map((c) => Number(c.revenue || 0)));
    el.innerHTML = items.map((c) => {
      const pct = Math.min(100, Math.round((Number(c.revenue || 0) / maxRev) * 100));
      return `
        <div class="analytics-list-row" style="display:block;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="text-transform:capitalize;">${esc(c.category.replace(/-/g, ' '))}</strong>
            <span>${formatCurrency(c.revenue)} (${c.unitsSold} units)</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderRecentTransactions(orders) {
    const tbody = document.getElementById('recentTransactionsBody');
    if (!tbody) return;
    if (!orders.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="color:var(--admin-text-muted);text-align:center;">No transactions yet.</td></tr>';
      return;
    }
    tbody.innerHTML = orders.map((o) => `
      <tr>
        <td><strong>#${esc(o.orderNumber)}</strong></td>
        <td>${esc(o.customerName)}</td>
        <td><strong>${formatCurrency(o.totalAmount)}</strong></td>
        <td><span class="badge-pill ${getStatusBadgeClass(o.status)}">${esc(o.status)}</span></td>
      </tr>
    `).join('');
  }

  function renderRecentCustomers(users) {
    const tbody = document.getElementById('recentCustomersBody');
    if (!tbody) return;
    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="color:var(--admin-text-muted);text-align:center;">No customers yet.</td></tr>';
      return;
    }
    tbody.innerHTML = users.map((u) => `
      <tr>
        <td><strong>${esc(u.fullName)}</strong></td>
        <td>${esc(u.email)}</td>
        <td><span class="badge-pill ${u.emailVerified ? 'badge-success' : 'badge-warning'}">${u.emailVerified ? 'Verified' : 'Pending'}</span></td>
        <td>${u.orderCount}</td>
      </tr>
    `).join('');
  }

  // --------------------------------------------------------------------------
  // Products & Category Dropdown
  // --------------------------------------------------------------------------
  function populateProductCategoryDropdown() {
    const sel = document.getElementById('prodCategory');
    if (!sel) return;
    sel.innerHTML = adminState.categories.map((c) =>
      `<option value="${esc(c.slug)}">${esc(c.name)}</option>`
    ).join('');
  }

  function renderProductsTable() {
    const tbody = document.getElementById('adminProductsTableBody');
    if (!tbody) return;
    const term = (document.getElementById('adminProductSearch')?.value || '').trim().toLowerCase();
    const list = adminState.products.filter((p) =>
      !term ||
      (p.name || '').toLowerCase().includes(term) ||
      (p.brand || '').toLowerCase().includes(term) ||
      (p.category || '').toLowerCase().includes(term)
    );

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--admin-text-muted);">No matching products.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map((p) => `
      <tr>
        <td><img src="${esc(p.image)}" alt="${esc(p.name)}" class="admin-thumb" /></td>
        <td>
          <strong>${esc(p.name)}</strong>
          ${p.tag ? `<div style="margin-top:3px;"><span class="badge-pill badge-info">${esc(p.tag)}</span></div>` : ''}
        </td>
        <td>${esc(p.brand)}</td>
        <td style="text-transform:capitalize;">${esc(p.category.replace(/-/g, ' '))}</td>
        <td>
          <strong>${formatCurrency(p.price)}</strong>
          <div style="font-size:0.75rem;color:var(--admin-text-muted);text-decoration:line-through;">${formatCurrency(p.originalPrice)}</div>
        </td>
        <td>
          <span class="badge-pill ${p.stockQuantity <= 0 ? 'badge-danger' : (p.stockQuantity <= 10 ? 'badge-warning' : 'badge-success')}">
            ${p.stockQuantity} in stock
          </span>
        </td>
        <td>
          <button type="button" class="admin-action-btn edit-prod-btn" data-id="${esc(p.id)}">Edit</button>
          <button type="button" class="admin-action-btn danger delete-prod-btn" data-id="${esc(p.id)}">Delete</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.edit-prod-btn').forEach((btn) =>
      btn.addEventListener('click', () => openProductModal(btn.dataset.id))
    );
    tbody.querySelectorAll('.delete-prod-btn').forEach((btn) =>
      btn.addEventListener('click', () => deleteAdminProduct(btn.dataset.id))
    );
  }

  function openProductModal(productId = null) {
    const modal = document.getElementById('adminProductModal');
    const overlay = document.getElementById('adminProductOverlay');
    const title = document.getElementById('adminProductModalTitle');
    const form = document.getElementById('adminProductForm');
    if (!modal || !overlay || !form) return;

    adminState.editingProductId = productId;
    form.reset();

    if (productId) {
      const prod = adminState.products.find((p) => p.id === productId);
      if (prod) {
        title.textContent = `Edit Product: ${prod.name}`;
        document.getElementById('prodName').value = prod.name;
        document.getElementById('prodBrand').value = prod.brand;
        document.getElementById('prodCategory').value = prod.category;
        document.getElementById('prodPrice').value = prod.price;
        document.getElementById('prodOriginalPrice').value = prod.originalPrice;
        document.getElementById('prodStock').value = prod.stockQuantity ?? 50;
        document.getElementById('prodTag').value = prod.tag || '';
        document.getElementById('prodDiscount').value = prod.discount || '';
        document.getElementById('prodImageUrl').value = prod.image;
        document.getElementById('prodDescription').value = prod.description;
      }
    } else {
      title.textContent = 'Add New Beauty Product';
      document.getElementById('prodStock').value = 50;
    }

    overlay.classList.add('open');
    modal.classList.add('open');
  }

  function closeProductModal() {
    document.getElementById('adminProductOverlay')?.classList.remove('open');
    document.getElementById('adminProductModal')?.classList.remove('open');
  }

  async function deleteAdminProduct(id) {
    if (!confirm('Delete this product permanently from the catalog?')) return;
    try {
      await window.ApiClient.adminDeleteProduct(id);
      showAdminToast('Product deleted.');
      await Promise.all([loadAdminProducts(), loadOverviewAndAnalytics(), loadAdminCategories()]);
    } catch (err) {
      showAdminToast(err.message || 'Could not delete product.', true);
    }
  }

  // --------------------------------------------------------------------------
  // Categories Management
  // --------------------------------------------------------------------------
  function renderCategoriesTable() {
    const tbody = document.getElementById('adminCategoriesTableBody');
    if (!tbody) return;
    tbody.innerHTML = adminState.categories.map((c) => `
      <tr>
        <td style="font-size:1.35rem;">${esc(c.icon || '✨')}</td>
        <td>
          <strong>${esc(c.name)}</strong>
          <div style="font-size:0.76rem;color:var(--admin-text-muted);">${esc(c.description)}</div>
        </td>
        <td><code>${esc(c.slug)}</code></td>
        <td>${c.displayOrder}</td>
        <td>${c.productCount ?? 0}</td>
        <td>
          <span class="badge-pill ${c.active ? 'badge-success' : 'badge-muted'}">
            ${c.active ? 'Active' : 'Hidden'}
          </span>
        </td>
        <td>
          <button type="button" class="admin-action-btn edit-cat-btn" data-slug="${esc(c.slug)}">Edit</button>
          <button type="button" class="admin-action-btn danger delete-cat-btn" data-slug="${esc(c.slug)}">Delete</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.edit-cat-btn').forEach((b) =>
      b.addEventListener('click', () => openCategoryModal(b.dataset.slug))
    );
    tbody.querySelectorAll('.delete-cat-btn').forEach((b) =>
      b.addEventListener('click', () => deleteCategory(b.dataset.slug))
    );
  }

  function openCategoryModal(slug = null) {
    const modal = document.getElementById('adminCategoryModal');
    const overlay = document.getElementById('adminCategoryOverlay');
    const title = document.getElementById('adminCategoryModalTitle');
    const form = document.getElementById('adminCategoryForm');
    if (!modal || !overlay || !form) return;

    adminState.editingCategorySlug = slug;
    form.reset();

    const slugInput = document.getElementById('catSlugInput');
    if (slug) {
      const cat = adminState.categories.find((c) => c.slug === slug);
      if (cat) {
        title.textContent = `Edit Category: ${cat.name}`;
        slugInput.value = cat.slug;
        slugInput.readOnly = true;
        document.getElementById('catNameInput').value = cat.name;
        document.getElementById('catIconInput').value = cat.icon || '✨';
        document.getElementById('catOrderInput').value = cat.displayOrder ?? 1;
        document.getElementById('catDescInput').value = cat.description || '';
        document.getElementById('catActiveInput').checked = !!cat.active;
      }
    } else {
      title.textContent = 'Add Storefront Category';
      slugInput.readOnly = false;
      document.getElementById('catOrderInput').value = adminState.categories.length + 1;
      document.getElementById('catActiveInput').checked = true;
    }

    overlay.classList.add('open');
    modal.classList.add('open');
  }

  function closeCategoryModal() {
    document.getElementById('adminCategoryOverlay')?.classList.remove('open');
    document.getElementById('adminCategoryModal')?.classList.remove('open');
  }

  async function deleteCategory(slug) {
    if (!confirm(`Delete category "${slug}"? Categories with existing products should remain or be reassigned first.`)) return;
    try {
      await window.ApiClient.adminDeleteCategory(slug);
      showAdminToast('Category deleted.');
      await loadAdminCategories();
    } catch (err) {
      showAdminToast(err.message || 'Could not delete category.', true);
    }
  }

  // --------------------------------------------------------------------------
  // Inventory Monitor & Inline Stock Update
  // --------------------------------------------------------------------------
  function renderInventoryTable() {
    const tbody = document.getElementById('adminInventoryTableBody');
    if (!tbody) return;
    const filter = document.getElementById('inventoryFilterSelect')?.value || 'ALL';
    const items = adminState.products.filter((p) => {
      if (filter === 'LOW') return p.stockQuantity > 0 && p.stockQuantity <= 10;
      if (filter === 'OUT') return (p.stockQuantity || 0) <= 0;
      return true;
    });

    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--admin-text-muted);">No SKUs matching inventory filter.</td></tr>';
      return;
    }

    tbody.innerHTML = items.map((p) => {
      const qty = p.stockQuantity ?? 0;
      const statusPill = qty <= 0
        ? '<span class="badge-pill badge-danger">Out of Stock</span>'
        : qty <= 10
          ? '<span class="badge-pill badge-warning">Low Stock</span>'
          : '<span class="badge-pill badge-success">In Stock</span>';

      return `
        <tr>
          <td><strong>${esc(p.name)}</strong></td>
          <td>${esc(p.brand)}</td>
          <td style="text-transform:capitalize;">${esc(p.category.replace(/-/g, ' '))}</td>
          <td>${formatCurrency(p.price)}</td>
          <td>${statusPill}</td>
          <td>
            <div class="inline-stock-group">
              <input type="number" class="inline-stock-input" id="stockInput-${esc(p.id)}" min="0" value="${qty}">
              <button type="button" class="admin-action-btn update-stock-btn" data-id="${esc(p.id)}">Update</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.update-stock-btn').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const val = Number(document.getElementById(`stockInput-${id}`)?.value);
        if (Number.isNaN(val) || val < 0) {
          showAdminToast('Stock quantity cannot be negative.', true);
          return;
        }
        try {
          await window.ApiClient.adminUpdateStock(id, val);
          showAdminToast('Inventory updated.');
          await loadAdminProducts();
        } catch (err) {
          showAdminToast(err.message || 'Stock update failed.', true);
        }
      })
    );
  }

  // --------------------------------------------------------------------------
  // Orders & Manage Modal
  // --------------------------------------------------------------------------
  function renderOrdersTable() {
    const tbody = document.getElementById('adminOrdersTableBody');
    if (!tbody) return;
    const filter = document.getElementById('adminOrderStatusFilter')?.value || 'ALL';
    const filtered = filter === 'ALL'
      ? adminState.orders
      : adminState.orders.filter((o) => o.status === filter);

    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--admin-text-muted);">No orders match the selected filter.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map((o) => `
      <tr>
        <td><strong>#${esc(o.orderNumber)}</strong></td>
        <td>
          <div>${esc(o.customerName)}</div>
          <div style="font-size:0.75rem;color:var(--admin-text-muted);">${esc(o.customerEmail)}</div>
        </td>
        <td><strong>${formatCurrency(o.totalAmount)}</strong></td>
        <td><span class="badge-pill ${getStatusBadgeClass(o.paymentStatus)}">${esc(o.paymentStatus)}</span></td>
        <td><span class="badge-pill ${getStatusBadgeClass(o.status)}">${esc(o.status)}</span></td>
        <td>${formatDate(o.createdAt)}</td>
        <td>
          <button type="button" class="admin-action-btn manage-order-btn" data-id="${o.id}">Manage</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.manage-order-btn').forEach((btn) =>
      btn.addEventListener('click', () => openManageOrderModal(Number(btn.dataset.id)))
    );
  }

  function openManageOrderModal(orderId) {
    const order = adminState.orders.find((o) => o.id === orderId);
    const modal = document.getElementById('adminOrderModal');
    const overlay = document.getElementById('adminOrderOverlay');
    const body = document.getElementById('adminOrderModalBody');
    if (!order || !modal || !overlay || !body) return;

    document.getElementById('adminOrderModalTitle').textContent = `Manage Order #${order.orderNumber}`;
    const statuses = [
      'PENDING_OTP', 'CONFIRMED', 'PACKED', 'SHIPPED',
      'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'RETURN_REQUESTED', 'RETURNED',
    ];

    body.innerHTML = `
      <div class="analytics-list-row" style="display:block;margin-bottom:14px;">
        <div><strong>Customer:</strong> ${esc(order.customerName)} (${esc(order.customerEmail)})</div>
        <div><strong>Delivery:</strong> ${esc(order.deliveryRecipientName || order.customerName)} • ${esc(order.deliveryPhone || '')}</div>
        <div style="font-size:0.8rem;color:var(--admin-text-muted);margin-top:4px;">${esc(order.shippingAddress)}</div>
        <div style="margin-top:6px;">
          <strong>Total:</strong> ${formatCurrency(order.totalAmount)}
          ${order.couponCode ? `• <span class="badge-pill badge-success">Coupon ${esc(order.couponCode)} (-${formatCurrency(order.couponDiscountAmount)})</span>` : ''}
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <div class="form-label">Ordered Items</div>
        <ul style="padding-left:18px;font-size:0.84rem;color:var(--admin-text-muted);">
          ${(order.items || []).map((it) => `<li>${esc(it.productName)} × ${it.quantity} — ${formatCurrency(it.unitPrice * it.quantity)}</li>`).join('')}
        </ul>
      </div>

      <form id="adminUpdateOrderForm">
        <div class="form-row-2">
          <div class="form-group">
            <label for="orderStatusSelect" class="form-label">Order Status</label>
            <select id="orderStatusSelect" class="form-input">
              ${statuses.map((s) => `<option value="${s}" ${order.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="orderPaymentSelect" class="form-label">Payment Status</label>
            <select id="orderPaymentSelect" class="form-input">
              <option value="PENDING" ${order.paymentStatus === 'PENDING' ? 'selected' : ''}>PENDING</option>
              <option value="PAID" ${order.paymentStatus === 'PAID' ? 'selected' : ''}>PAID</option>
              <option value="REFUNDED" ${order.paymentStatus === 'REFUNDED' ? 'selected' : ''}>REFUNDED</option>
            </select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label for="orderCourierInput" class="form-label">Courier Partner</label>
            <input type="text" id="orderCourierInput" class="form-input" value="${esc(order.courierName || '')}" placeholder="e.g. BlueDart / Delhivery">
          </div>
          <div class="form-group">
            <label for="orderTrackingInput" class="form-label">Tracking Number</label>
            <input type="text" id="orderTrackingInput" class="form-input" value="${esc(order.trackingNumber || '')}" placeholder="AWB / Tracking ID">
          </div>
        </div>
        <div class="form-group">
          <label for="orderNoteInput" class="form-label">Status Note (emailed to customer)</label>
          <input type="text" id="orderNoteInput" class="form-input" placeholder="e.g. Dispatched from Mumbai beauty hub">
        </div>
        <button type="submit" class="btn-auth-submit">Save Order Status &amp; Notify Customer</button>
      </form>
    `;

    document.getElementById('adminUpdateOrderForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await window.ApiClient.adminUpdateOrderStatus(order.id, {
          status: document.getElementById('orderStatusSelect').value,
          paymentStatus: document.getElementById('orderPaymentSelect').value,
          courierName: document.getElementById('orderCourierInput').value.trim(),
          trackingNumber: document.getElementById('orderTrackingInput').value.trim(),
          note: document.getElementById('orderNoteInput').value.trim(),
        });
        showAdminToast(`Order #${order.orderNumber} updated.`);
        closeManageOrderModal();
        await Promise.all([loadAdminOrders(), loadOverviewAndAnalytics()]);
      } catch (err) {
        showAdminToast(err.message || 'Could not update order.', true);
      }
    });

    overlay.classList.add('open');
    modal.classList.add('open');
  }

  function closeManageOrderModal() {
    document.getElementById('adminOrderOverlay')?.classList.remove('open');
    document.getElementById('adminOrderModal')?.classList.remove('open');
  }

  // --------------------------------------------------------------------------
  // Payments Section
  // --------------------------------------------------------------------------
  function renderPaymentsSection() {
    const kpiRow = document.getElementById('paymentsKpiRow');
    const tbody = document.getElementById('adminPaymentsTableBody');
    if (!tbody || !kpiRow) return;

    const orders = adminState.orders || [];
    const paidSum = orders.filter((o) => o.paymentStatus === 'PAID').reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const pendingSum = orders.filter((o) => o.paymentStatus === 'PENDING').reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const refundedSum = orders.filter((o) => o.paymentStatus === 'REFUNDED').reduce((s, o) => s + Number(o.totalAmount || 0), 0);

    kpiRow.innerHTML = `
      <div class="stat-card highlight"><span>Settled Revenue (PAID)</span><strong style="color:var(--admin-success);">${formatCurrency(paidSum)}</strong></div>
      <div class="stat-card"><span>Pending Collections</span><strong style="color:var(--admin-warning);">${formatCurrency(pendingSum)}</strong></div>
      <div class="stat-card"><span>Refunded Amount</span><strong style="color:var(--admin-danger);">${formatCurrency(refundedSum)}</strong></div>
      <div class="stat-card"><span>Total Transactions</span><strong>${orders.length}</strong></div>
    `;

    const filter = document.getElementById('paymentStatusFilter')?.value || 'ALL';
    const list = filter === 'ALL' ? orders : orders.filter((o) => o.paymentStatus === filter);

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--admin-text-muted);">No matching transactions.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map((o) => `
      <tr>
        <td><strong>#${esc(o.orderNumber)}</strong></td>
        <td>${esc(o.customerName)}</td>
        <td>${formatCurrency(o.subtotalAmount)}</td>
        <td>${o.couponCode ? `<span class="badge-pill badge-success">${esc(o.couponCode)} (-${formatCurrency(o.couponDiscountAmount)})</span>` : '-'}</td>
        <td><strong>${formatCurrency(o.totalAmount)}</strong></td>
        <td><span class="badge-pill ${getStatusBadgeClass(o.paymentStatus)}">${esc(o.paymentStatus)}</span></td>
        <td><span class="badge-pill ${getStatusBadgeClass(o.status)}">${esc(o.status)}</span></td>
        <td><button type="button" class="admin-action-btn manage-pay-order-btn" data-id="${o.id}">Update</button></td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.manage-pay-order-btn').forEach((b) =>
      b.addEventListener('click', () => openManageOrderModal(Number(b.dataset.id)))
    );
  }

  // --------------------------------------------------------------------------
  // Customers Section & Detail Modal
  // --------------------------------------------------------------------------
  function renderUsersTable() {
    const tbody = document.getElementById('adminUsersTableBody');
    if (!tbody) return;
    if (!adminState.users.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--admin-text-muted);">No users found.</td></tr>';
      return;
    }

    tbody.innerHTML = adminState.users.map((u) => `
      <tr>
        <td><strong>${esc(u.fullName)}</strong></td>
        <td>${esc(u.email)}</td>
        <td>${esc(u.phone || '-')}</td>
        <td><span class="badge-pill ${u.role === 'ADMIN' ? 'badge-info' : 'badge-muted'}">${esc(u.role)}</span></td>
        <td><span class="badge-pill ${u.emailVerified ? 'badge-success' : 'badge-warning'}">${u.emailVerified ? 'Verified' : 'Unverified'}</span></td>
        <td><span class="badge-pill ${u.active ? 'badge-success' : 'badge-danger'}">${u.active ? 'Active' : 'Disabled'}</span></td>
        <td>${u.orderCount ?? 0}</td>
        <td>
          <button type="button" class="admin-action-btn view-user-btn" data-id="${u.id}">Details</button>
          ${u.role !== 'ADMIN' ? `
            <button type="button" class="admin-action-btn ${u.active ? 'danger' : ''} toggle-user-btn" data-id="${u.id}" data-active="${u.active}">
              ${u.active ? 'Deactivate' : 'Activate'}
            </button>
          ` : ''}
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.view-user-btn').forEach((b) =>
      b.addEventListener('click', () => openUserDetailModal(Number(b.dataset.id)))
    );
    tbody.querySelectorAll('.toggle-user-btn').forEach((b) =>
      b.addEventListener('click', () => toggleUserStatus(Number(b.dataset.id), b.dataset.active === 'true'))
    );
  }

  async function openUserDetailModal(userId) {
    const modal = document.getElementById('adminUserModal');
    const overlay = document.getElementById('adminUserOverlay');
    const body = document.getElementById('adminUserModalBody');
    if (!modal || !overlay || !body) return;

    overlay.classList.add('open');
    modal.classList.add('open');
    body.innerHTML = '<p style="color:var(--admin-text-muted);">Loading customer profile...</p>';

    try {
      const detail = await window.ApiClient.adminGetUserDetail(userId);
      const ordersHtml = (detail.recentOrders || []).length
        ? detail.recentOrders.map((o) => `
          <div class="analytics-list-row">
            <div>
              <strong>#${esc(o.orderNumber)}</strong>
              <div class="admin-card-sub">${formatDate(o.createdAt)} • ${(o.items || []).length} item(s)</div>
            </div>
            <div style="text-align:right;">
              <strong>${formatCurrency(o.totalAmount)}</strong>
              <div><span class="badge-pill ${getStatusBadgeClass(o.status)}">${esc(o.status)}</span></div>
            </div>
          </div>
        `).join('')
        : '<p class="admin-card-sub">No orders placed yet.</p>';

      body.innerHTML = `
        <div class="analytics-list-row" style="display:block;margin-bottom:14px;">
          <h4 style="font-size:1.05rem;margin-bottom:4px;">${esc(detail.fullName)}</h4>
          <div class="admin-card-sub">${esc(detail.email)} • ${esc(detail.phone || 'No mobile')}</div>
          <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">
            <span class="badge-pill badge-info">${esc(detail.role)}</span>
            <span class="badge-pill ${detail.emailVerified ? 'badge-success' : 'badge-warning'}">${detail.emailVerified ? 'Email Verified' : 'Unverified'}</span>
            <span class="badge-pill ${detail.active ? 'badge-success' : 'badge-danger'}">${detail.active ? 'Active' : 'Deactivated'}</span>
          </div>
        </div>
        <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px;">
          <div class="stat-card" style="padding:12px;"><span>Orders</span><strong style="font-size:1.3rem;">${detail.orderCount}</strong></div>
          <div class="stat-card" style="padding:12px;"><span>Total Spent</span><strong style="font-size:1.3rem;">${formatCurrency(detail.totalSpent)}</strong></div>
          <div class="stat-card" style="padding:12px;"><span>Addresses</span><strong style="font-size:1.3rem;">${detail.addressCount}</strong></div>
        </div>
        <div class="form-label">Recent Order History</div>
        <div class="analytics-list">${ordersHtml}</div>
      `;
    } catch (err) {
      body.innerHTML = `<p style="color:var(--admin-danger);">${esc(err.message || 'Could not load customer details.')}</p>`;
    }
  }

  function closeUserDetailModal() {
    document.getElementById('adminUserOverlay')?.classList.remove('open');
    document.getElementById('adminUserModal')?.classList.remove('open');
  }

  async function toggleUserStatus(userId, currentlyActive) {
    try {
      await window.ApiClient.adminUpdateUserStatus(userId, !currentlyActive);
      showAdminToast(`Customer account ${!currentlyActive ? 'activated' : 'deactivated'}.`);
      await Promise.all([loadAdminUsers(document.getElementById('adminUserSearchInput')?.value || ''), loadOverviewAndAnalytics()]);
    } catch (err) {
      showAdminToast(err.message || 'Could not update status.', true);
    }
  }

  // --------------------------------------------------------------------------
  // Reviews Moderation
  // --------------------------------------------------------------------------
  function renderReviewsTable() {
    const tbody = document.getElementById('adminReviewsTableBody');
    if (!tbody) return;
    if (!adminState.reviews.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--admin-text-muted);">No product reviews submitted yet.</td></tr>';
      return;
    }
    tbody.innerHTML = adminState.reviews.map((r) => `
      <tr>
        <td><strong>${esc(r.productName)}</strong></td>
        <td>${esc(r.reviewerName)}</td>
        <td><span class="badge-pill badge-success">${r.rating} ★</span></td>
        <td style="max-width:340px;">${esc(r.comment)}</td>
        <td>${formatDate(r.createdAt)}</td>
        <td><button type="button" class="admin-action-btn danger delete-review-btn" data-id="${r.id}">Delete</button></td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.delete-review-btn').forEach((b) =>
      b.addEventListener('click', async () => {
        if (!confirm('Remove this customer review?')) return;
        try {
          await window.ApiClient.adminDeleteReview(b.dataset.id);
          showAdminToast('Review deleted.');
          await Promise.all([loadAdminReviews(), loadAdminProducts()]);
        } catch (err) {
          showAdminToast(err.message || 'Could not delete review.', true);
        }
      })
    );
  }

  // --------------------------------------------------------------------------
  // Coupons Management
  // --------------------------------------------------------------------------
  function renderCouponsTable() {
    const tbody = document.getElementById('adminCouponsTableBody');
    if (!tbody) return;
    if (!adminState.coupons.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--admin-text-muted);">No promotional coupons configured.</td></tr>';
      return;
    }
    tbody.innerHTML = adminState.coupons.map((c) => `
      <tr>
        <td><strong style="color:var(--admin-accent);letter-spacing:0.6px;">${esc(c.code)}</strong></td>
        <td><strong>${c.discountPercent}% OFF</strong></td>
        <td>${formatCurrency(c.minOrderAmount)}</td>
        <td>${formatCurrency(c.maxDiscountAmount)}</td>
        <td>${c.expiryDate ? esc(c.expiryDate) : 'No expiry'}</td>
        <td><span class="badge-pill ${c.active ? 'badge-success' : 'badge-muted'}">${c.active ? 'Active' : 'Inactive'}</span></td>
        <td>
          <button type="button" class="admin-action-btn edit-coupon-btn" data-id="${c.id}">Edit</button>
          <button type="button" class="admin-action-btn danger delete-coupon-btn" data-id="${c.id}">Delete</button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.edit-coupon-btn').forEach((b) =>
      b.addEventListener('click', () => openCouponModal(Number(b.dataset.id)))
    );
    tbody.querySelectorAll('.delete-coupon-btn').forEach((b) =>
      b.addEventListener('click', async () => {
        if (!confirm('Delete this coupon permanently?')) return;
        try {
          await window.ApiClient.adminDeleteCoupon(b.dataset.id);
          showAdminToast('Coupon deleted.');
          await loadAdminCoupons();
        } catch (err) {
          showAdminToast(err.message || 'Could not delete coupon.', true);
        }
      })
    );
  }

  function openCouponModal(couponId = null) {
    const modal = document.getElementById('adminCouponModal');
    const overlay = document.getElementById('adminCouponOverlay');
    const title = document.getElementById('adminCouponModalTitle');
    const form = document.getElementById('adminCouponForm');
    if (!modal || !overlay || !form) return;

    adminState.editingCouponId = couponId;
    form.reset();

    if (couponId) {
      const c = adminState.coupons.find((item) => item.id === couponId);
      if (c) {
        title.textContent = `Edit Coupon: ${c.code}`;
        document.getElementById('couponCodeInput').value = c.code;
        document.getElementById('couponPercentInput').value = c.discountPercent;
        document.getElementById('couponMinOrderInput').value = c.minOrderAmount;
        document.getElementById('couponMaxDiscountInput').value = c.maxDiscountAmount;
        document.getElementById('couponExpiryInput').value = c.expiryDate || '';
        document.getElementById('couponActiveInput').checked = !!c.active;
      }
    } else {
      title.textContent = 'Create Discount Coupon';
      document.getElementById('couponActiveInput').checked = true;
    }

    overlay.classList.add('open');
    modal.classList.add('open');
  }

  function closeCouponModal() {
    document.getElementById('adminCouponOverlay')?.classList.remove('open');
    document.getElementById('adminCouponModal')?.classList.remove('open');
  }

  // --------------------------------------------------------------------------
  // Reports & CSV Export
  // --------------------------------------------------------------------------
  function renderReportsSection() {
    const kpi = document.getElementById('reportsKpiGrid');
    const monthlyBody = document.getElementById('reportsMonthlyTableBody');
    const catBody = document.getElementById('reportsCategoryTableBody');
    if (!kpi || !monthlyBody || !catBody) return;

    const overview = adminState.overview || { totalOrders: 0, totalRevenue: 0, deliveredOrders: 0 };
    const analytics = adminState.analytics || { monthlySales: [], categoryBreakdown: [] };
    const avgOrderVal = overview.totalOrders > 0 ? Math.round(overview.totalRevenue / overview.totalOrders) : 0;
    const fulfillmentRate = overview.totalOrders > 0 ? Math.round((overview.deliveredOrders / overview.totalOrders) * 100) : 0;

    kpi.innerHTML = `
      <div class="stat-card highlight"><span>Average Order Value</span><strong>${formatCurrency(avgOrderVal)}</strong></div>
      <div class="stat-card"><span>Delivery Fulfillment Rate</span><strong style="color:var(--admin-success);">${fulfillmentRate}%</strong></div>
      <div class="stat-card"><span>Active Coupons</span><strong>${adminState.coupons.filter((c) => c.active).length}</strong></div>
      <div class="stat-card"><span>Customer Reviews</span><strong>${adminState.reviews.length}</strong></div>
    `;

    monthlyBody.innerHTML = (analytics.monthlySales || []).map((m) => `
      <tr>
        <td>${esc(m.label)}</td>
        <td>${m.orders}</td>
        <td><strong>${formatCurrency(m.revenue)}</strong></td>
      </tr>
    `).join('');

    catBody.innerHTML = (analytics.categoryBreakdown || []).length
      ? analytics.categoryBreakdown.map((c) => `
        <tr>
          <td style="text-transform:capitalize;">${esc(c.category.replace(/-/g, ' '))}</td>
          <td>${c.unitsSold}</td>
          <td><strong>${formatCurrency(c.revenue)}</strong></td>
        </tr>
      `).join('')
      : '<tr><td colspan="3" style="text-align:center;color:var(--admin-text-muted);">No category sales data yet.</td></tr>';
  }

  function downloadCsv(filename, rows) {
    const csv = rows.map((row) =>
      row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
    ).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  // --------------------------------------------------------------------------
  // Store Settings Section
  // --------------------------------------------------------------------------
  function renderSystemConfigBox(s) {
    const box = document.getElementById('adminSystemConfigBox');
    if (!box || !s) return;
    box.innerHTML = `
      <div class="sys-info-row"><span>Database Engine</span><strong>${esc(s.databaseType || 'H2 Embedded')}</strong></div>
      <div class="sys-info-row"><span>Free Delivery Threshold</span><strong>${formatCurrency(s.freeDeliveryThreshold)}</strong></div>
      <div class="sys-info-row"><span>Standard Delivery Fee</span><strong>${formatCurrency(s.standardDeliveryCharge)}</strong></div>
      <div class="sys-info-row"><span>Frontend Base URL</span><strong>${esc(s.frontendUrl || '-')}</strong></div>
      <div class="sys-info-row"><span>SMTP Email Service</span>
        <span class="badge-pill ${s.smtpConfigured ? 'badge-success' : 'badge-warning'}">
          ${s.smtpConfigured ? 'Connected (' + esc(s.smtpHost) + ')' : 'Console Log Mode (Set .env SMTP)'}
        </span>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // Event Binding
  // --------------------------------------------------------------------------
  function bindEvents() {
    document.getElementById('adminLoginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('adminEmailInput').value.trim();
      const password = document.getElementById('adminPasswordInput').value;
      const btn = document.getElementById('adminLoginBtn');
      const alertBox = document.getElementById('adminLoginAlert');

      alertBox.classList.add('hidden');
      btn.disabled = true;
      btn.textContent = 'Signing in...';

      try {
        const res = await window.ApiClient.adminLogin({ email, password });
        if (!res.user || res.user.role !== 'ADMIN') {
          throw new Error('Administrator access required.');
        }
        window.ApiClient.setAdminSession(res.token, res.user);
        showDashboardView(res.user);
        await loadAllDashboardData();
      } catch (err) {
        alertBox.textContent = err.message || 'Invalid administrator credentials.';
        alertBox.className = 'inline-alert alert-error';
        alertBox.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Sign In to Admin Portal';
      }
    });

    document.getElementById('adminLogoutBtn')?.addEventListener('click', handleAdminLogout);
    document.getElementById('adminSidebarLogoutBtn')?.addEventListener('click', handleAdminLogout);

    // Mobile sidebar toggle
    document.getElementById('adminSidebarToggleBtn')?.addEventListener('click', () => {
      document.getElementById('adminSidebar')?.classList.toggle('open');
    });

    // Sidebar Navigation
    document.querySelectorAll('.admin-nav-btn[data-section]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const section = btn.dataset.section;
        adminState.activeSection = section;
        document.querySelectorAll('.admin-nav-btn[data-section]').forEach((b) =>
          b.classList.toggle('active', b === btn)
        );
        document.querySelectorAll('.admin-section').forEach((sec) => {
          sec.classList.toggle('hidden', sec.id !== `adminSection-${section}`);
        });
        document.getElementById('adminSidebar')?.classList.remove('open');
      });
    });

    document.getElementById('refreshOverviewBtn')?.addEventListener('click', loadAllDashboardData);

    // Products search, modal, upload & submit
    document.getElementById('adminProductSearch')?.addEventListener('input', renderProductsTable);
    document.getElementById('openNewProductBtn')?.addEventListener('click', () => openProductModal(null));
    document.getElementById('closeAdminProductModal')?.addEventListener('click', closeProductModal);
    document.getElementById('adminProductOverlay')?.addEventListener('click', closeProductModal);

    document.getElementById('prodImageFileInput')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const res = await window.ApiClient.adminUploadProductImage(file);
        document.getElementById('prodImageUrl').value = res.imageUrl;
        showAdminToast('Product image uploaded.');
      } catch (err) {
        showAdminToast(err.message || 'Image upload failed.', true);
      }
    });

    document.getElementById('adminProductForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('prodName').value.trim(),
        brand: document.getElementById('prodBrand').value.trim(),
        category: document.getElementById('prodCategory').value,
        price: Number(document.getElementById('prodPrice').value),
        originalPrice: Number(document.getElementById('prodOriginalPrice').value),
        stockQuantity: Number(document.getElementById('prodStock').value),
        tag: document.getElementById('prodTag').value.trim(),
        discount: document.getElementById('prodDiscount').value.trim(),
        image: document.getElementById('prodImageUrl').value.trim(),
        description: document.getElementById('prodDescription').value.trim(),
      };

      try {
        if (adminState.editingProductId) {
          await window.ApiClient.adminUpdateProduct(adminState.editingProductId, payload);
          showAdminToast('Product updated successfully.');
        } else {
          await window.ApiClient.adminCreateProduct(payload);
          showAdminToast('New beauty product added.');
        }
        closeProductModal();
        await Promise.all([loadAdminProducts(), loadOverviewAndAnalytics(), loadAdminCategories()]);
      } catch (err) {
        showAdminToast(err.message || 'Could not save product.', true);
      }
    });

    // Categories modal & form
    document.getElementById('openNewCategoryBtn')?.addEventListener('click', () => openCategoryModal(null));
    document.getElementById('closeAdminCategoryModal')?.addEventListener('click', closeCategoryModal);
    document.getElementById('adminCategoryOverlay')?.addEventListener('click', closeCategoryModal);
    document.getElementById('adminCategoryForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await window.ApiClient.adminUpsertCategory({
          slug: document.getElementById('catSlugInput').value.trim().toLowerCase(),
          name: document.getElementById('catNameInput').value.trim(),
          icon: document.getElementById('catIconInput').value.trim() || '✨',
          displayOrder: Number(document.getElementById('catOrderInput').value || 1),
          description: document.getElementById('catDescInput').value.trim(),
          active: document.getElementById('catActiveInput').checked,
        });
        showAdminToast('Category saved.');
        closeCategoryModal();
        await loadAdminCategories();
      } catch (err) {
        showAdminToast(err.message || 'Could not save category.', true);
      }
    });

    // Inventory filter
    document.getElementById('inventoryFilterSelect')?.addEventListener('change', renderInventoryTable);

    // Orders & Payments filters & modals
    document.getElementById('adminOrderStatusFilter')?.addEventListener('change', renderOrdersTable);
    document.getElementById('paymentStatusFilter')?.addEventListener('change', renderPaymentsSection);
    document.getElementById('closeAdminOrderModal')?.addEventListener('click', closeManageOrderModal);
    document.getElementById('adminOrderOverlay')?.addEventListener('click', closeManageOrderModal);

    // Customers search & modal
    document.getElementById('adminUserSearchInput')?.addEventListener('input', (e) => {
      loadAdminUsers(e.target.value.trim());
    });
    document.getElementById('closeAdminUserModal')?.addEventListener('click', closeUserDetailModal);
    document.getElementById('adminUserOverlay')?.addEventListener('click', closeUserDetailModal);

    // Coupons modal & form
    document.getElementById('openNewCouponBtn')?.addEventListener('click', () => openCouponModal(null));
    document.getElementById('closeAdminCouponModal')?.addEventListener('click', closeCouponModal);
    document.getElementById('adminCouponOverlay')?.addEventListener('click', closeCouponModal);
    document.getElementById('adminCouponForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const expiryRaw = document.getElementById('couponExpiryInput').value;
      const payload = {
        code: document.getElementById('couponCodeInput').value.trim().toUpperCase(),
        discountPercent: Number(document.getElementById('couponPercentInput').value),
        minOrderAmount: Number(document.getElementById('couponMinOrderInput').value),
        maxDiscountAmount: Number(document.getElementById('couponMaxDiscountInput').value),
        expiryDate: expiryRaw || null,
        active: document.getElementById('couponActiveInput').checked,
      };
      try {
        if (adminState.editingCouponId) {
          await window.ApiClient.adminUpdateCoupon(adminState.editingCouponId, payload);
          showAdminToast('Coupon updated.');
        } else {
          await window.ApiClient.adminCreateCoupon(payload);
          showAdminToast('Coupon created.');
        }
        closeCouponModal();
        await loadAdminCoupons();
      } catch (err) {
        showAdminToast(err.message || 'Could not save coupon.', true);
      }
    });

    // Reports CSV exports
    document.getElementById('exportOrdersCsvBtn')?.addEventListener('click', () => {
      const rows = [
        ['Order Number', 'Customer Name', 'Customer Email', 'Subtotal', 'Coupon', 'Coupon Discount', 'Final Total', 'Payment Status', 'Order Status', 'Placed At'],
        ...(adminState.orders || []).map((o) => [
          o.orderNumber, o.customerName, o.customerEmail, o.subtotalAmount,
          o.couponCode || '', o.couponDiscountAmount || 0, o.totalAmount,
          o.paymentStatus, o.status, o.createdAt,
        ]),
      ];
      downloadCsv('glow-beauty-orders.csv', rows);
      showAdminToast('Orders CSV exported.');
    });

    document.getElementById('exportSalesCsvBtn')?.addEventListener('click', () => {
      const monthly = adminState.analytics?.monthlySales || [];
      const rows = [
        ['Month', 'Orders Count', 'Revenue (INR)'],
        ...monthly.map((m) => [m.label, m.orders, m.revenue]),
      ];
      downloadCsv('glow-beauty-monthly-sales.csv', rows);
      showAdminToast('Monthly Sales CSV exported.');
    });

    // Store Settings Form
    document.getElementById('adminSettingsForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const updated = await window.ApiClient.adminUpdateSettings({
          storeName: document.getElementById('settingStoreName').value.trim(),
          announcementText: document.getElementById('settingAnnouncement').value.trim(),
        });
        adminState.settings = updated;
        renderSystemConfigBox(updated);
        showAdminToast('Store settings saved.');
      } catch (err) {
        showAdminToast(err.message || 'Could not save settings.', true);
      }
    });
  }

  function startAdminApp() {
    bindEvents();
    initAdminSession();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startAdminApp);
  } else {
    startAdminApp();
  }
})();
