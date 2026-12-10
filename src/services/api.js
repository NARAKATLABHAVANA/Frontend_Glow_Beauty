/**
 * Glow Beauty Store - Backend REST API Client
 * Connects Customer Storefront & Admin Dashboard to http://localhost:8080/api
 */

const API_BASE_URL = (
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) ||
  'http://localhost:8080/api'
).replace(/\/+$/, '');
const AUTH_TOKEN_KEY = 'glow_beauty_token';
const AUTH_USER_KEY = 'glow_beauty_user';
const ADMIN_TOKEN_KEY = 'glow_beauty_admin_token';
const ADMIN_USER_KEY = 'glow_beauty_admin_user';

const ApiClient = {
  baseUrl: API_BASE_URL,

  getToken() {
    try { return localStorage.getItem(AUTH_TOKEN_KEY); } catch { return null; }
  },
  getUser() {
    try {
      const raw = localStorage.getItem(AUTH_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  setSession(token, user) {
    try {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    } catch (e) { console.error(e); }
  },
  clearSession() {
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
    } catch (e) { console.error(e); }
  },
  isAuthenticated() {
    return Boolean(this.getToken());
  },

  getAdminToken() {
    try { return localStorage.getItem(ADMIN_TOKEN_KEY); } catch { return null; }
  },
  getAdminUser() {
    try {
      const raw = localStorage.getItem(ADMIN_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  setAdminSession(token, user) {
    try {
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
      localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user));
    } catch (e) { console.error(e); }
  },
  clearAdminSession() {
    try {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      localStorage.removeItem(ADMIN_USER_KEY);
    } catch (e) { console.error(e); }
  },

  async request(path, options = {}, useAdminToken = false) {
    const isFormData = options.body instanceof FormData;
    const headers = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {})
    };

    const token = useAdminToken ? this.getAdminToken() : this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : null;

    if (!response.ok) {
      const message = (data && data.message) ? data.message : `Request failed (${response.status})`;
      const error = new Error(message);
      error.status = response.status;
      error.code = data?.code || null;
      throw error;
    }

    return data;
  },

  /* ---- Public Catalog, Categories, Coupons & Settings ---- */
  health() { return this.request('/health'); },
  getCategories() { return this.request('/categories'); },
  getActiveCoupons() { return this.request('/coupons/active'); },
  validateCoupon(code, subtotal) {
    return this.request('/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal })
    });
  },
  getPublicSettings() { return this.request('/settings/public'); },

  getProducts(category = 'all', search = '') {
    const params = new URLSearchParams();
    if (category && category !== 'all') params.set('category', category);
    if (search && search.trim()) params.set('search', search.trim());
    const q = params.toString();
    return this.request(`/products${q ? `?${q}` : ''}`);
  },
  getProductReviews(productId) {
    return this.request(`/products/${encodeURIComponent(productId)}/reviews`);
  },
  addProductReview(productId, payload) {
    return this.request(`/products/${encodeURIComponent(productId)}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  /* ---- Customer & Admin Auth ---- */
  register(payload) { return this.request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }); },
  verifyOtp(payload) { return this.request('/auth/verify-otp', { method: 'POST', body: JSON.stringify(payload) }); },
  resendOtp(payload) { return this.request('/auth/resend-otp', { method: 'POST', body: JSON.stringify(payload) }); },
  login(payload) { return this.request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }); },
  requestLoginOtp(payload) { return this.request('/auth/login-otp/request', { method: 'POST', body: JSON.stringify(payload) }); },
  verifyLoginOtp(payload) { return this.request('/auth/login-otp/verify', { method: 'POST', body: JSON.stringify(payload) }); },
  adminLogin(payload) { return this.request('/auth/admin/login', { method: 'POST', body: JSON.stringify(payload) }); },
  forgotPassword(payload) { return this.request('/auth/forgot-password', { method: 'POST', body: JSON.stringify(payload) }); },
  resetPassword(payload) { return this.request('/auth/reset-password', { method: 'POST', body: JSON.stringify(payload) }); },
  getMe() { return this.request('/auth/me'); },

  /* ---- Cart, Wishlist, Addresses, Location & Orders ---- */
  getCart() { return this.request('/cart'); },
  addToCart(productId, quantity = 1) {
    return this.request('/cart/items', { method: 'POST', body: JSON.stringify({ productId, quantity }) });
  },
  updateCartItem(productId, quantity) {
    return this.request(`/cart/items/${encodeURIComponent(productId)}`, { method: 'PUT', body: JSON.stringify({ quantity }) });
  },
  removeFromCart(productId) {
    return this.request(`/cart/items/${encodeURIComponent(productId)}`, { method: 'DELETE' });
  },
  clearCart() { return this.request('/cart', { method: 'DELETE' }); },

  getWishlist() { return this.request('/wishlist'); },
  addToWishlist(productId) { return this.request(`/wishlist/${encodeURIComponent(productId)}`, { method: 'POST' }); },
  removeFromWishlist(productId) { return this.request(`/wishlist/${encodeURIComponent(productId)}`, { method: 'DELETE' }); },

  getAddresses() { return this.request('/addresses'); },
  createAddress(payload) { return this.request('/addresses', { method: 'POST', body: JSON.stringify(payload) }); },
  updateAddress(id, payload) { return this.request(`/addresses/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }); },
  setDefaultAddress(id) { return this.request(`/addresses/${encodeURIComponent(id)}/default`, { method: 'PATCH' }); },
  deleteAddress(id) { return this.request(`/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }); },

  lookupPinCode(pinCode) { return this.request(`/location/pincode/${encodeURIComponent(pinCode)}`); },
  searchLocality(query) { return this.request(`/location/search?q=${encodeURIComponent(query)}`); },
  reverseGeocode(lat, lon) { return this.request(`/location/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`); },

  checkout(payload) { return this.request('/orders/checkout', { method: 'POST', body: JSON.stringify(payload) }); },
  verifyOrderOtp(orderId, otp) {
    return this.request(`/orders/${encodeURIComponent(orderId)}/verify-otp`, { method: 'POST', body: JSON.stringify({ otp }) });
  },
  resendOrderOtp(orderId) { return this.request(`/orders/${encodeURIComponent(orderId)}/resend-otp`, { method: 'POST' }); },
  getOrders() { return this.request('/orders'); },

  subscribeNewsletter(email) {
    return this.request('/newsletter/subscribe', { method: 'POST', body: JSON.stringify({ email }) });
  },

  /* ---- Admin Endpoints ---- */
  adminGetMe() { return this.request('/auth/me', {}, true); },
  adminOverview() { return this.request('/admin/overview', {}, true); },
  adminAnalytics() { return this.request('/admin/analytics', {}, true); },
  adminListUsers(search = '') {
    const q = search && search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return this.request(`/admin/users${q}`, {}, true);
  },
  adminGetUserDetail(userId) { return this.request(`/admin/users/${encodeURIComponent(userId)}`, {}, true); },
  adminUpdateUserStatus(userId, active) {
    return this.request(`/admin/users/${encodeURIComponent(userId)}/status`, { method: 'PATCH', body: JSON.stringify({ active }) }, true);
  },

  adminCreateProduct(payload) { return this.request('/admin/products', { method: 'POST', body: JSON.stringify(payload) }, true); },
  adminUpdateProduct(id, payload) { return this.request(`/admin/products/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }, true); },
  adminUpdateStock(id, stockQuantity) {
    return this.request(`/admin/products/${encodeURIComponent(id)}/stock`, { method: 'PATCH', body: JSON.stringify({ stockQuantity }) }, true);
  },
  adminDeleteProduct(id) { return this.request(`/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' }, true); },
  adminUploadProductImage(file) {
    const formData = new FormData();
    formData.append('file', file);
    return this.request('/admin/products/upload-image', { method: 'POST', body: formData }, true);
  },

  adminListCategories() { return this.request('/admin/categories', {}, true); },
  adminUpsertCategory(payload) { return this.request('/admin/categories', { method: 'POST', body: JSON.stringify(payload) }, true); },
  adminDeleteCategory(slug) { return this.request(`/admin/categories/${encodeURIComponent(slug)}`, { method: 'DELETE' }, true); },

  adminListOrders() { return this.request('/admin/orders', {}, true); },
  adminUpdateOrderStatus(orderId, payload) {
    return this.request(`/admin/orders/${encodeURIComponent(orderId)}/status`, { method: 'PATCH', body: JSON.stringify(payload) }, true);
  },

  adminListReviews() { return this.request('/admin/reviews', {}, true); },
  adminDeleteReview(id) { return this.request(`/admin/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' }, true); },

  adminListCoupons() { return this.request('/admin/coupons', {}, true); },
  adminCreateCoupon(payload) { return this.request('/admin/coupons', { method: 'POST', body: JSON.stringify(payload) }, true); },
  adminUpdateCoupon(id, payload) { return this.request(`/admin/coupons/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }, true); },
  adminDeleteCoupon(id) { return this.request(`/admin/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' }, true); },

  adminGetSettings() { return this.request('/admin/settings', {}, true); },
  adminUpdateSettings(payload) { return this.request('/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }, true); }
};

window.ApiClient = ApiClient;
