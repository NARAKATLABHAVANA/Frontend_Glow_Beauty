/**
 * Glow Beauty Store - Smart Address Book & PIN Code Manager
 * Handles Address CRUD, Indian PIN code auto-detection with multiple post offices,
 * +91 mobile validation, default address selection, and checkout integration.
 */

const AddressBook = {
  addresses: [],
  selectedCheckoutAddressId: null,
  editingAddressId: null,
  currentPostOffices: [],
  mapCoords: { latitude: null, longitude: null, mapDisplayName: '' },
  onSelectChangeCallback: null,

  init() {
    const openNewBtns = document.querySelectorAll('.open-add-address-btn');
    const closeAddressFormBtn = document.getElementById('closeAddressFormModal');
    const addressFormOverlay = document.getElementById('addressFormOverlay');
    const addressForm = document.getElementById('smartAddressForm');
    const postOfficeSelect = document.getElementById('addrPostOfficeSelect');

    openNewBtns.forEach((btn) =>
      btn.addEventListener('click', () => {
        if (!window.ApiClient.isAuthenticated()) {
          window.showToast('Please sign in to save delivery addresses.', 'error');
          if (window.openAuthModal) window.openAuthModal('login');
          return;
        }
        this.openFormModal(null);
      })
    );

    if (closeAddressFormBtn) {
      closeAddressFormBtn.addEventListener('click', () => this.closeFormModal());
    }
    if (addressFormOverlay) {
      addressFormOverlay.addEventListener('click', () => this.closeFormModal());
    }

    // Bind +91 10-digit mobile & 6-digit PIN inputs
    window.Validators.bindIndianMobileInput(
      document.getElementById('addrMobile'),
      document.getElementById('addrMobileError')
    );

    window.Validators.bindPinCodeInput(
      document.getElementById('addrPinCode'),
      document.getElementById('addrPinError'),
      (validPin) => this.handlePinLookup(validPin)
    );

    if (postOfficeSelect) {
      postOfficeSelect.addEventListener('change', (e) => {
        this.applySelectedPostOffice(e.target.value);
      });
    }

    if (addressForm) {
      addressForm.addEventListener('submit', (e) => this.handleSaveSubmit(e));
    }

    // Address type pill buttons
    document.querySelectorAll('.address-type-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.address-type-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        const hiddenInput = document.getElementById('addrTypeInput');
        if (hiddenInput) hiddenInput.value = pill.dataset.type;
      });
    });

    // Initialize interactive map picker
    if (window.MapPicker) {
      window.MapPicker.init((confirmedLoc) => this.applyMapConfirmation(confirmedLoc));
    }
  },

  async loadAddresses() {
    if (!window.ApiClient || !window.ApiClient.isAuthenticated()) {
      this.addresses = [];
      this.selectedCheckoutAddressId = null;
      this.renderAddressBook();
      this.renderCheckoutAddresses();
      return;
    }

    try {
      this.addresses = await window.ApiClient.getAddresses();
      const defaultAddr = this.addresses.find((a) => a.defaultAddress) || this.addresses[0];
      if (
        !this.selectedCheckoutAddressId ||
        !this.addresses.some((a) => a.id === this.selectedCheckoutAddressId)
      ) {
        this.selectedCheckoutAddressId = defaultAddr ? defaultAddr.id : null;
      }
      this.renderAddressBook();
      this.renderCheckoutAddresses();
    } catch (err) {
      console.warn('Could not load addresses:', err.message);
    }
  },

  getSelectedCheckoutAddress() {
    return this.addresses.find((a) => a.id === this.selectedCheckoutAddressId) || null;
  },

  openFormModal(existingAddress = null) {
    const modal = document.getElementById('addressFormModal');
    const overlay = document.getElementById('addressFormOverlay');
    const titleEl = document.getElementById('addressFormModalTitle');
    const form = document.getElementById('smartAddressForm');
    if (!modal || !overlay || !form) return;

    form.reset();
    this.editingAddressId = existingAddress ? existingAddress.id : null;
    this.currentPostOffices = [];
    this.clearPostOfficeSelector();
    document.getElementById('addrPinError').textContent = '';
    document.getElementById('addrMobileError').textContent = '';
    document.getElementById('addrPinStatus').textContent = '';

    if (titleEl) {
      titleEl.textContent = existingAddress ? 'Edit Delivery Address' : 'Add New Delivery Address';
    }

    const user = window.ApiClient.getUser();
    const defaultPhone = user && user.phone ? window.Validators.sanitizeDigits(user.phone.replace(/^\+91/, ''), 10) : '';

    document.getElementById('addrFullName').value = existingAddress
      ? existingAddress.fullName
      : (user?.fullName || '');
    document.getElementById('addrMobile').value = existingAddress
      ? existingAddress.mobileNumber
      : defaultPhone;
    document.getElementById('addrPinCode').value = existingAddress ? existingAddress.pinCode : '';
    document.getElementById('addrHouseNo').value = existingAddress ? existingAddress.houseNumber : '';
    document.getElementById('addrStreetArea').value = existingAddress ? existingAddress.streetArea : '';
    document.getElementById('addrLandmark').value = existingAddress?.landmark || '';
    document.getElementById('addrCity').value = existingAddress ? existingAddress.city : '';
    document.getElementById('addrDistrict').value = existingAddress ? existingAddress.district : '';
    document.getElementById('addrState').value = existingAddress ? existingAddress.state : '';
    document.getElementById('addrDefaultCheckbox').checked = existingAddress
      ? Boolean(existingAddress.defaultAddress)
      : this.addresses.length === 0;

    const typeVal = existingAddress ? existingAddress.addressType : 'HOME';
    document.getElementById('addrTypeInput').value = typeVal;
    document.querySelectorAll('.address-type-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.type === typeVal);
    });

    this.mapCoords = {
      latitude: existingAddress?.latitude ?? null,
      longitude: existingAddress?.longitude ?? null,
      mapDisplayName: existingAddress?.mapDisplayName || ''
    };
    this.updateCoordsBadge();

    modal.classList.add('open');
    overlay.classList.add('open');
    document.body.classList.add('modal-open');

    if (window.MapPicker) {
      window.MapPicker.resetForAddress(existingAddress);
    }

    if (existingAddress && existingAddress.pinCode) {
      this.handlePinLookup(existingAddress.pinCode, existingAddress.postOffice, true);
    }
  },

  closeFormModal() {
    const modal = document.getElementById('addressFormModal');
    const overlay = document.getElementById('addressFormOverlay');
    if (modal) modal.classList.remove('open');
    if (overlay) overlay.classList.remove('open');
    if (!document.querySelector('.auth-modal.open') && !document.querySelector('.cart-drawer.open')) {
      document.body.classList.remove('modal-open');
    }
  },

  async handlePinLookup(pinCode, preselectedPostOffice = '', preserveExistingFields = false) {
    const statusEl = document.getElementById('addrPinStatus');
    const errorEl = document.getElementById('addrPinError');

    if (errorEl) errorEl.textContent = '';
    if (statusEl) {
      statusEl.textContent = 'Looking up Indian PIN code...';
      statusEl.classList.remove('error');
    }

    try {
      let result;
      try {
        result = await window.ApiClient.lookupPinCode(pinCode);
      } catch (backendErr) {
        if (backendErr.status === 400) throw backendErr;
        // Fallback direct India Post lookup if backend is unreachable
        const resp = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pinCode)}`);
        const json = await resp.json();
        const first = Array.isArray(json) ? json[0] : null;
        if (!first || first.Status !== 'Success' || !Array.isArray(first.PostOffice)) {
          result = { valid: false, message: `Invalid or unknown Indian PIN code: ${pinCode}`, postOffices: [] };
        } else {
          result = {
            valid: true,
            message: `Found ${first.PostOffice.length} locality option(s)`,
            postOffices: first.PostOffice.map((po) => ({
              name: po.Name || '',
              branchType: po.BranchType || '',
              deliveryStatus: po.DeliveryStatus || '',
              block: po.Block || '',
              district: po.District || '',
              division: po.Division || '',
              state: po.State || ''
            }))
          };
        }
      }

      if (!result.valid || !result.postOffices || !result.postOffices.length) {
        this.currentPostOffices = [];
        this.clearPostOfficeSelector();
        if (statusEl) statusEl.textContent = '';
        if (errorEl) errorEl.textContent = result.message || 'Invalid PIN code. Please check and re-enter.';
        return;
      }

      this.currentPostOffices = result.postOffices;
      this.renderPostOfficeSelector(result.postOffices, preselectedPostOffice);

      if (result.postOffices.length === 1) {
        if (statusEl) {
          statusEl.textContent = `Verified PIN ${pinCode}: ${result.postOffices[0].name}, ${result.postOffices[0].district}, ${result.postOffices[0].state}`;
        }
        if (!preserveExistingFields) {
          this.applySelectedPostOffice(result.postOffices[0].name);
        }
      } else {
        if (statusEl) {
          statusEl.textContent = `${result.postOffices.length} localities found for PIN ${pinCode}. Please select your exact post office / locality below.`;
        }
        // Only populate District & State when user chooses a locality, or fill if preselected
        if (preselectedPostOffice) {
          this.applySelectedPostOffice(preselectedPostOffice, preserveExistingFields);
        }
      }
    } catch (err) {
      if (statusEl) statusEl.textContent = '';
      if (errorEl) errorEl.textContent = err.message || 'Could not validate PIN code right now.';
    }
  },

  clearPostOfficeSelector() {
    const group = document.getElementById('addrPostOfficeGroup');
    const select = document.getElementById('addrPostOfficeSelect');
    if (group) group.classList.add('hidden');
    if (select) select.innerHTML = '';
  },

  renderPostOfficeSelector(options, preselectedName = '') {
    const group = document.getElementById('addrPostOfficeGroup');
    const select = document.getElementById('addrPostOfficeSelect');
    if (!group || !select) return;

    group.classList.remove('hidden');

    if (options.length === 1) {
      const po = options[0];
      select.innerHTML = `<option value="${po.name}">${po.name} (${po.district}, ${po.state})</option>`;
      select.value = po.name;
      return;
    }

    // Multiple options: never guess an incorrect location — prompt explicit selection
    select.innerHTML =
      `<option value="">-- Select Post Office / Locality (${options.length} available) --</option>` +
      options
        .map(
          (po) =>
            `<option value="${po.name}">${po.name} — ${po.block && po.block !== 'NA' ? po.block + ', ' : ''}${po.district}</option>`
        )
        .join('');

    if (preselectedName && options.some((o) => o.name === preselectedName)) {
      select.value = preselectedName;
    }
  },

  applySelectedPostOffice(postOfficeName, preserveExistingFields = false) {
    const chosen = this.currentPostOffices.find((po) => po.name === postOfficeName);
    if (!chosen) return;

    if (!preserveExistingFields) {
      const cityInput = document.getElementById('addrCity');
      const districtInput = document.getElementById('addrDistrict');
      const stateInput = document.getElementById('addrState');
      const streetInput = document.getElementById('addrStreetArea');

      const cityVal =
        chosen.block && chosen.block !== 'NA' ? chosen.block : chosen.division || chosen.district;
      if (cityInput) cityInput.value = cityVal;
      if (districtInput) districtInput.value = chosen.district || '';
      if (stateInput) stateInput.value = chosen.state || '';
      if (streetInput && !streetInput.value.trim()) {
        streetInput.value = chosen.name;
      }
    }
  },

  applyMapConfirmation(loc) {
    this.mapCoords = {
      latitude: loc.latitude,
      longitude: loc.longitude,
      mapDisplayName: loc.displayName || ''
    };
    this.updateCoordsBadge();

    const streetInput = document.getElementById('addrStreetArea');
    const cityInput = document.getElementById('addrCity');
    const districtInput = document.getElementById('addrDistrict');
    const stateInput = document.getElementById('addrState');
    const pinInput = document.getElementById('addrPinCode');

    if (streetInput && !streetInput.value.trim()) {
      const parts = [loc.road, loc.suburb].filter(Boolean);
      if (parts.length) streetInput.value = parts.join(', ');
    }
    if (cityInput && !cityInput.value.trim() && loc.city) {
      cityInput.value = loc.city;
    }
    if (districtInput && !districtInput.value.trim() && loc.district) {
      districtInput.value = loc.district;
    }
    if (stateInput && !stateInput.value.trim() && loc.state) {
      stateInput.value = loc.state;
    }
    if (pinInput && !pinInput.value.trim() && loc.pinCode && loc.pinCode.length === 6) {
      pinInput.value = loc.pinCode;
      this.handlePinLookup(loc.pinCode);
    }

    if (window.showToast) {
      window.showToast('Map delivery coordinates attached to address!');
    }
  },

  updateCoordsBadge() {
    const badge = document.getElementById('addrCoordsBadge');
    if (!badge) return;
    if (this.mapCoords.latitude != null && this.mapCoords.longitude != null) {
      badge.textContent = `📍 Map Pin Saved (${this.mapCoords.latitude}, ${this.mapCoords.longitude})`;
      badge.classList.remove('hidden');
    } else {
      badge.textContent = '';
      badge.classList.add('hidden');
    }
  },

  async handleSaveSubmit(e) {
    e.preventDefault();

    const fullName = document.getElementById('addrFullName').value.trim();
    const mobileVal = document.getElementById('addrMobile').value;
    const pinVal = document.getElementById('addrPinCode').value;
    const houseNumber = document.getElementById('addrHouseNo').value.trim();
    const streetArea = document.getElementById('addrStreetArea').value.trim();
    const postOfficeSelect = document.getElementById('addrPostOfficeSelect');
    const postOffice = postOfficeSelect ? postOfficeSelect.value.trim() : '';
    const landmark = document.getElementById('addrLandmark').value.trim();
    const city = document.getElementById('addrCity').value.trim();
    const district = document.getElementById('addrDistrict').value.trim();
    const state = document.getElementById('addrState').value.trim();
    const addressType = document.getElementById('addrTypeInput').value || 'HOME';
    const defaultAddress = document.getElementById('addrDefaultCheckbox').checked;

    const mobileCheck = window.Validators.validateIndianMobile(mobileVal);
    if (!mobileCheck.valid) {
      document.getElementById('addrMobileError').textContent = mobileCheck.message;
      window.showToast(mobileCheck.message, 'error');
      return;
    }

    const pinCheck = window.Validators.validatePinCode(pinVal);
    if (!pinCheck.valid) {
      document.getElementById('addrPinError').textContent = pinCheck.message;
      window.showToast(pinCheck.message, 'error');
      return;
    }

    if (this.currentPostOffices.length > 1 && !postOffice) {
      window.showToast('Please select your Post Office / Locality for this PIN code.', 'error');
      if (postOfficeSelect) postOfficeSelect.focus();
      return;
    }

    const payload = {
      fullName,
      mobileNumber: mobileCheck.value,
      pinCode: pinCheck.value,
      houseNumber,
      streetArea,
      postOffice: postOffice || null,
      landmark: landmark || null,
      city,
      district,
      state,
      addressType,
      defaultAddress,
      latitude: this.mapCoords.latitude,
      longitude: this.mapCoords.longitude,
      mapDisplayName: this.mapCoords.mapDisplayName || null
    };

    try {
      const saveBtn = document.getElementById('saveAddressSubmitBtn');
      if (saveBtn) saveBtn.disabled = true;

      let saved;
      if (this.editingAddressId) {
        saved = await window.ApiClient.updateAddress(this.editingAddressId, payload);
        window.showToast('Delivery address updated!');
      } else {
        saved = await window.ApiClient.createAddress(payload);
        window.showToast('New delivery address saved!');
      }

      await this.loadAddresses();
      if (saved && saved.id) {
        this.selectedCheckoutAddressId = saved.id;
        this.renderCheckoutAddresses();
      }
      this.closeFormModal();
    } catch (err) {
      window.showToast(err.message || 'Could not save address.', 'error');
    } finally {
      const saveBtn = document.getElementById('saveAddressSubmitBtn');
      if (saveBtn) saveBtn.disabled = false;
    }
  },

  async setDefault(id) {
    try {
      await window.ApiClient.setDefaultAddress(id);
      this.selectedCheckoutAddressId = id;
      await this.loadAddresses();
      window.showToast('Default delivery address updated!');
    } catch (err) {
      window.showToast(err.message || 'Could not set default address.', 'error');
    }
  },

  async deleteAddress(id) {
    const confirmed = window.confirm('Are you sure you want to delete this saved delivery address?');
    if (!confirmed) return;

    try {
      await window.ApiClient.deleteAddress(id);
      await this.loadAddresses();
      window.showToast('Address removed from your Address Book.');
    } catch (err) {
      window.showToast(err.message || 'Failed to delete address.', 'error');
    }
  },

  renderAddressBook() {
    const container = document.getElementById('addressBookList');
    if (!container) return;

    if (!window.ApiClient.isAuthenticated()) {
      container.innerHTML = '<p class="muted-empty-text">Please sign in to manage your saved addresses.</p>';
      return;
    }

    if (!this.addresses.length) {
      container.innerHTML = `
        <div class="address-empty-box">
          <div style="font-size:2rem;margin-bottom:8px;">📍</div>
          <p>No saved delivery addresses yet. Add one with smart PIN lookup and map pin!</p>
        </div>
      `;
      return;
    }

    container.innerHTML = this.addresses
      .map(
        (addr) => `
      <div class="address-card ${addr.defaultAddress ? 'is-default' : ''}">
        <div class="address-card-top">
          <div class="address-badges">
            <span class="address-type-badge type-${addr.addressType.toLowerCase()}">${addr.addressType}</span>
            ${addr.defaultAddress ? '<span class="address-default-badge">DEFAULT</span>' : ''}
            ${addr.latitude != null ? '<span class="address-map-badge">📍 Map Pinned</span>' : ''}
          </div>
          <div class="address-card-actions">
            ${!addr.defaultAddress ? `<button type="button" class="addr-action-link" onclick="AddressBook.setDefault(${addr.id})">Set Default</button>` : ''}
            <button type="button" class="addr-action-link" onclick="AddressBook.editById(${addr.id})">Edit</button>
            <button type="button" class="addr-action-link danger" onclick="AddressBook.deleteAddress(${addr.id})">Delete</button>
          </div>
        </div>
        <div class="address-recipient">${addr.fullName} • <span class="address-phone">${addr.countryCode} ${addr.mobileNumber}</span></div>
        <div class="address-lines">
          ${addr.houseNumber}, ${addr.streetArea}${addr.postOffice ? ', ' + addr.postOffice : ''}${addr.landmark ? ' (Near ' + addr.landmark + ')' : ''}<br>
          ${addr.city}, ${addr.district}, ${addr.state} — <strong>${addr.pinCode}</strong>
        </div>
      </div>
    `
      )
      .join('');
  },

  editById(id) {
    const found = this.addresses.find((a) => a.id === id);
    if (found) this.openFormModal(found);
  },

  renderCheckoutAddresses() {
    const container = document.getElementById('checkoutAddressSelector');
    if (!container) return;

    if (!window.ApiClient.isAuthenticated()) {
      container.innerHTML = `
        <div class="checkout-signin-notice">
          <span>Sign in to choose or save a delivery address with PIN auto-fill & map pin.</span>
        </div>
      `;
      return;
    }

    if (!this.addresses.length) {
      container.innerHTML = `
        <div class="checkout-no-address">
          <span>No saved addresses found.</span>
          <button type="button" class="btn-inline-add-addr" onclick="AddressBook.openFormModal(null)">+ Add Delivery Address</button>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="checkout-addr-header">
        <span>Select Delivery Address</span>
        <button type="button" class="btn-inline-add-addr" onclick="AddressBook.openFormModal(null)">+ Add New</button>
      </div>
      <div class="checkout-addr-options">
        ${this.addresses
          .map(
            (addr) => `
          <label class="checkout-addr-option ${this.selectedCheckoutAddressId === addr.id ? 'selected' : ''}">
            <input
              type="radio"
              name="checkoutAddressId"
              value="${addr.id}"
              ${this.selectedCheckoutAddressId === addr.id ? 'checked' : ''}
            />
            <div class="checkout-addr-info">
              <div class="checkout-addr-title">
                <strong>${addr.fullName}</strong>
                <span class="address-type-badge type-${addr.addressType.toLowerCase()}">${addr.addressType}</span>
                ${addr.defaultAddress ? '<span class="address-default-badge">DEFAULT</span>' : ''}
              </div>
              <div class="checkout-addr-text">
                ${addr.houseNumber}, ${addr.streetArea}, ${addr.city}, ${addr.state} - <strong>${addr.pinCode}</strong>
              </div>
              <div class="checkout-addr-phone">Mobile: ${addr.countryCode} ${addr.mobileNumber}</div>
            </div>
          </label>
        `
          )
          .join('')}
      </div>
    `;

    container.querySelectorAll('input[name="checkoutAddressId"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        this.selectedCheckoutAddressId = Number(e.target.value);
        this.renderCheckoutAddresses();
      });
    });
  }
};

window.AddressBook = AddressBook;
