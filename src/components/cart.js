/**
 * Glow Beauty Store - Shopping Cart & Coupon Manager
 * Syncs shopping bag with Spring Boot /api/cart, applies validated coupons,
 * and computes MRP, product discounts, delivery charges, and final payable amount.
 */

const CART_STORAGE_KEY = 'glow_beauty_cart';
const FREE_DELIVERY_THRESHOLD = 499;
const STANDARD_DELIVERY_CHARGE = 49;

const CartManager = {
  serverCart: null,
  appliedCoupon: null,

  getGuestItems() {
    try {
      const data = localStorage.getItem(CART_STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      return [];
    }
  },

  saveGuestItems(items) {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch (e) {}
  },

  getItems() {
    if (window.ApiClient && window.ApiClient.isAuthenticated() && this.serverCart) {
      return this.serverCart.items || [];
    }
    return this.getGuestItems();
  },

  async loadFromBackend() {
    if (!window.ApiClient || !window.ApiClient.isAuthenticated()) {
      this.serverCart = null;
      this.updateUI();
      return;
    }

    try {
      this.serverCart = await window.ApiClient.getCart();
      await this.revalidateCoupon();
      this.updateUI();
    } catch (err) {
      this.updateUI();
    }
  },

  async mergeGuestCartToBackend() {
    if (!window.ApiClient || !window.ApiClient.isAuthenticated()) return;
    const guestItems = this.getGuestItems();
    if (!guestItems.length) {
      await this.loadFromBackend();
      return;
    }

    try {
      for (const item of guestItems) {
        await window.ApiClient.addToCart(item.product.id, item.quantity);
      }
      this.saveGuestItems([]);
      await this.loadFromBackend();
    } catch (err) {
      console.warn('Failed to merge guest cart:', err.message);
    }
  },

  async addItem(productId, quantity = 1) {
    const product = (window.productsData || []).find((p) => p.id === productId);
    if (!product) return;

    if (window.ApiClient && window.ApiClient.isAuthenticated()) {
      try {
        this.serverCart = await window.ApiClient.addToCart(productId, quantity);
        await this.revalidateCoupon();
        this.updateUI();
        if (window.showToast) window.showToast(`Added "${product.name.slice(0, 24)}..." to your bag!`);
        return;
      } catch (err) {
        if (err.status === 401) {
          window.ApiClient.clearSession();
          if (window.updateAuthHeaderUI) window.updateAuthHeaderUI();
        } else {
          if (window.showToast) window.showToast(err.message, 'error');
          return;
        }
      }
    }

    const items = this.getGuestItems();
    const idx = items.findIndex((item) => item.product.id === productId);
    if (idx > -1) {
      items[idx].quantity += quantity;
    } else {
      items.push({ product, quantity });
    }
    this.saveGuestItems(items);
    await this.revalidateCoupon();
    this.updateUI();
    if (window.showToast) window.showToast(`Added "${product.name.slice(0, 24)}..." to your bag!`);
  },

  async updateQuantity(productId, delta) {
    const items = this.getItems();
    const item = items.find((i) => i.product.id === productId);
    if (!item) return;

    const newQty = item.quantity + delta;

    if (window.ApiClient && window.ApiClient.isAuthenticated()) {
      try {
        this.serverCart = await window.ApiClient.updateCartItem(productId, Math.max(0, newQty));
        await this.revalidateCoupon();
        this.updateUI();
        if (newQty <= 0 && window.showToast) window.showToast('Item removed from your bag.');
        return;
      } catch (err) {
        if (window.showToast) window.showToast(err.message, 'error');
        return;
      }
    }

    const guestItems = this.getGuestItems();
    const idx = guestItems.findIndex((i) => i.product.id === productId);
    if (idx > -1) {
      guestItems[idx].quantity += delta;
      if (guestItems[idx].quantity <= 0) {
        guestItems.splice(idx, 1);
        if (window.showToast) window.showToast('Item removed from your bag.');
      }
      this.saveGuestItems(guestItems);
      await this.revalidateCoupon();
      this.updateUI();
    }
  },

  async removeItem(productId) {
    if (window.ApiClient && window.ApiClient.isAuthenticated()) {
      try {
        this.serverCart = await window.ApiClient.removeFromCart(productId);
        await this.revalidateCoupon();
        this.updateUI();
        if (window.showToast) window.showToast('Item removed from bag.');
        return;
      } catch (err) {
        if (window.showToast) window.showToast(err.message, 'error');
        return;
      }
    }

    const filtered = this.getGuestItems().filter((item) => item.product.id !== productId);
    this.saveGuestItems(filtered);
    await this.revalidateCoupon();
    this.updateUI();
    if (window.showToast) window.showToast('Item removed from bag.');
  },

  async applyCouponCode(rawCode) {
    const subtotal = this.getTotal();
    if (subtotal <= 0) {
      throw new Error('Add items to your bag before applying a coupon.');
    }
    const res = await window.ApiClient.validateCoupon(rawCode, subtotal);
    this.appliedCoupon = res;
    this.updateUI();
    return res;
  },

  clearCoupon() {
    this.appliedCoupon = null;
    const input = document.getElementById('checkoutCouponInput');
    if (input) input.value = '';
    this.updateUI();
  },

  async revalidateCoupon() {
    if (!this.appliedCoupon) return;
    const subtotal = this.getTotal();
    if (subtotal <= 0) {
      this.appliedCoupon = null;
      return;
    }
    try {
      this.appliedCoupon = await window.ApiClient.validateCoupon(this.appliedCoupon.code, subtotal);
    } catch {
      this.appliedCoupon = null;
    }
  },

  getCount() {
    if (window.ApiClient && window.ApiClient.isAuthenticated() && this.serverCart) {
      return this.serverCart.totalCount || 0;
    }
    return this.getGuestItems().reduce((acc, curr) => acc + curr.quantity, 0);
  },

  getTotal() {
    if (window.ApiClient && window.ApiClient.isAuthenticated() && this.serverCart) {
      return this.serverCart.totalPrice || 0;
    }
    return this.getGuestItems().reduce((acc, curr) => acc + curr.product.price * curr.quantity, 0);
  },

  getOriginalTotal() {
    if (window.ApiClient && window.ApiClient.isAuthenticated() && this.serverCart) {
      return this.serverCart.originalTotalPrice || 0;
    }
    return this.getGuestItems().reduce(
      (acc, curr) => acc + (curr.product.originalPrice || curr.product.price) * curr.quantity,
      0
    );
  },

  getDeliveryCharge(netSubtotal) {
    if (netSubtotal <= 0) return 0;
    return netSubtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_CHARGE;
  },

  updateUI() {
    const items = this.getItems();
    const totalCount = this.getCount();
    const subtotalPrice = this.getTotal();
    const originalPrice = this.getOriginalTotal();
    const couponDiscount = this.appliedCoupon ? this.appliedCoupon.discountAmount : 0;
    const netSubtotal = Math.max(0, subtotalPrice - couponDiscount);
    const totalSavings = Math.max(0, originalPrice - subtotalPrice) + couponDiscount;
    const deliveryCharge = this.getDeliveryCharge(netSubtotal);
    const grandTotal = netSubtotal + deliveryCharge;

    document.querySelectorAll('.cart-badge').forEach((badge) => {
      badge.textContent = totalCount;
      badge.classList.toggle('hidden', totalCount <= 0);
    });

    const cartItemsContainer = document.getElementById('cartDrawerItems');
    const cartFooter = document.getElementById('cartDrawerFooter');
    const cartEmpty = document.getElementById('cartEmptyState');
    const cartMrpEl = document.getElementById('cartMrpAmount');
    const cartDiscountEl = document.getElementById('cartDiscountAmount');
    const cartCouponRow = document.getElementById('cartCouponRow');
    const cartCouponDiscountEl = document.getElementById('cartCouponDiscountAmount');
    const cartCouponLabelEl = document.getElementById('cartCouponCodeLabel');
    const cartSubtotalEl = document.getElementById('cartSubtotalAmount');
    const cartDeliveryEl = document.getElementById('cartDeliveryAmount');
    const cartGrandTotalEl = document.getElementById('cartGrandTotalAmount');
    const cartSavingsEl = document.getElementById('cartSavingsAmount');
    const cartCountTitleEl = document.getElementById('cartDrawerCount');

    if (cartCountTitleEl) cartCountTitleEl.textContent = `(${totalCount} items)`;
    if (!cartItemsContainer) return;

    if (items.length === 0) {
      cartItemsContainer.innerHTML = '';
      if (cartEmpty) cartEmpty.style.display = 'flex';
      if (cartFooter) cartFooter.style.display = 'none';
      return;
    }

    if (cartEmpty) cartEmpty.style.display = 'none';
    if (cartFooter) cartFooter.style.display = 'block';

    cartItemsContainer.innerHTML = items
      .map(
        (item) => `
      <div class="cart-item" data-id="${item.product.id}">
        <img src="${item.product.image}" alt="${item.product.name}" class="cart-item-img" />
        <div class="cart-item-info">
          <span class="cart-item-brand">${item.product.brand}</span>
          <h4 class="cart-item-name">${item.product.name}</h4>
          <div class="cart-item-price-row">
            <span class="cart-item-price">₹${(item.product.price * item.quantity).toLocaleString('en-IN')}</span>
            <span class="cart-item-unit">(₹${item.product.price.toLocaleString('en-IN')} × ${item.quantity})</span>
            ${
              item.product.originalPrice
                ? `<span class="cart-item-original">₹${(item.product.originalPrice * item.quantity).toLocaleString('en-IN')}</span>`
                : ''
            }
          </div>
          <div class="cart-item-actions">
            <div class="quantity-controller">
              <button type="button" class="qty-btn minus-btn" onclick="CartManager.updateQuantity('${item.product.id}', -1)" aria-label="Decrease quantity">−</button>
              <span class="qty-display">${item.quantity}</span>
              <button type="button" class="qty-btn plus-btn" onclick="CartManager.updateQuantity('${item.product.id}', 1)" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="remove-btn" onclick="CartManager.removeItem('${item.product.id}')" aria-label="Remove item">Remove</button>
          </div>
        </div>
      </div>
    `
      )
      .join('');

    if (cartMrpEl) cartMrpEl.textContent = `₹${originalPrice.toLocaleString('en-IN')}`;
    if (cartDiscountEl) cartDiscountEl.textContent = `-₹${Math.max(0, originalPrice - subtotalPrice).toLocaleString('en-IN')}`;
    if (cartCouponRow) {
      cartCouponRow.classList.toggle('hidden', couponDiscount <= 0);
      if (cartCouponLabelEl && this.appliedCoupon) cartCouponLabelEl.textContent = this.appliedCoupon.code;
      if (cartCouponDiscountEl) cartCouponDiscountEl.textContent = `-₹${couponDiscount.toLocaleString('en-IN')}`;
    }
    if (cartSubtotalEl) cartSubtotalEl.textContent = `₹${netSubtotal.toLocaleString('en-IN')}`;
    if (cartDeliveryEl) {
      cartDeliveryEl.textContent = deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`;
      cartDeliveryEl.classList.toggle('free-delivery', deliveryCharge === 0);
    }
    if (cartGrandTotalEl) cartGrandTotalEl.textContent = `₹${grandTotal.toLocaleString('en-IN')}`;
    if (cartSavingsEl) {
      cartSavingsEl.textContent = totalSavings > 0
        ? `Total savings on this order: ₹${totalSavings.toLocaleString('en-IN')}`
        : '';
    }

    if (window.AddressBook) {
      window.AddressBook.renderCheckoutAddresses();
    }
  }
};

window.CartManager = CartManager;
