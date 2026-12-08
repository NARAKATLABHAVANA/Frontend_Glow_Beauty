/**
 * Glow Beauty Store - Interactive Leaflet + OpenStreetMap Location Picker
 * Allows searching localities, clicking/dragging the delivery pin,
 * reverse geocoding coordinates, and using browser geolocation safely.
 */

const MapPicker = {
  map: null,
  marker: null,
  selectedLocation: null,
  confirmedLocation: null,
  onConfirmCallback: null,

  init(onConfirm) {
    this.onConfirmCallback = onConfirm;

    const searchBtn = document.getElementById('mapSearchBtn');
    const searchInput = document.getElementById('mapSearchInput');
    const currentLocBtn = document.getElementById('useCurrentLocationBtn');
    const confirmBtn = document.getElementById('confirmMapLocationBtn');

    if (searchBtn) {
      searchBtn.addEventListener('click', () => this.searchAddress());
    }
    if (searchInput) {
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.searchAddress();
        }
      });
    }
    if (currentLocBtn) {
      currentLocBtn.addEventListener('click', () => this.useCurrentLocation());
    }
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => this.confirmSelection());
    }
  },

  ensureMapInstance(initialLat = 20.5937, initialLng = 78.9629, hasExistingCoords = false) {
    const container = document.getElementById('addressMapContainer');
    if (!container) return;

    if (typeof window.L === 'undefined') {
      this.setStatus('Map library could not be loaded. Check your internet connection.', true);
      return;
    }

    const zoom = hasExistingCoords ? 16 : 5;

    if (!this.map) {
      this.map = window.L.map(container).setView([initialLat, initialLng], zoom);

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(this.map);

      this.map.on('click', (e) => {
        this.placeMarker(e.latlng.lat, e.latlng.lng, true);
      });
    } else {
      this.map.setView([initialLat, initialLng], zoom);
    }

    if (hasExistingCoords) {
      this.placeMarker(initialLat, initialLng, false);
    } else if (this.marker) {
      this.map.removeLayer(this.marker);
      this.marker = null;
    }

    setTimeout(() => {
      if (this.map) this.map.invalidateSize();
    }, 180);
  },

  resetForAddress(address) {
    const hasCoords = Boolean(
      address &&
      typeof address.latitude === 'number' &&
      typeof address.longitude === 'number'
    );
    const lat = hasCoords ? address.latitude : 20.5937;
    const lng = hasCoords ? address.longitude : 78.9629;

    this.selectedLocation = hasCoords
      ? {
          latitude: lat,
          longitude: lng,
          displayName: address.mapDisplayName || `${address.streetArea}, ${address.city}, ${address.state}`
        }
      : null;
    this.confirmedLocation = this.selectedLocation ? { ...this.selectedLocation } : null;

    const searchInput = document.getElementById('mapSearchInput');
    const resultsBox = document.getElementById('mapSearchResults');
    if (searchInput) searchInput.value = '';
    if (resultsBox) resultsBox.innerHTML = '';

    this.renderSelectionPreview();
    this.ensureMapInstance(lat, lng, hasCoords);
  },

  placeMarker(lat, lng, shouldReverseGeocode = true) {
    if (!this.map || typeof window.L === 'undefined') return;

    if (!this.marker) {
      this.marker = window.L.marker([lat, lng], { draggable: true }).addTo(this.map);
      this.marker.on('dragend', () => {
        const pos = this.marker.getLatLng();
        this.handleCoordinateChange(pos.lat, pos.lng, true);
      });
    } else {
      this.marker.setLatLng([lat, lng]);
    }

    this.handleCoordinateChange(lat, lng, shouldReverseGeocode);
  },

  async handleCoordinateChange(lat, lng, shouldReverseGeocode) {
    const roundedLat = Number(lat.toFixed(6));
    const roundedLng = Number(lng.toFixed(6));

    this.selectedLocation = {
      latitude: roundedLat,
      longitude: roundedLng,
      displayName: this.selectedLocation?.displayName || `Coordinates: ${roundedLat}, ${roundedLng}`
    };
    this.renderSelectionPreview();

    if (!shouldReverseGeocode) return;

    this.setStatus('Identifying address at selected pin...');
    try {
      const result = await this.reverseGeocode(roundedLat, roundedLng);
      this.selectedLocation = {
        ...result,
        latitude: roundedLat,
        longitude: roundedLng
      };
      this.setStatus('Location identified. Click "Confirm Delivery Location" to apply.');
      this.renderSelectionPreview();
    } catch (err) {
      this.setStatus(err.message || 'Pinned coordinates saved. Unable to fetch street name.', true);
      this.renderSelectionPreview();
    }
  },

  async reverseGeocode(lat, lon) {
    try {
      return await window.ApiClient.reverseGeocode(lat, lon);
    } catch {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!resp.ok) throw new Error('Reverse geocoding failed.');
      const data = await resp.json();
      const addr = data.address || {};
      return {
        latitude: Number(lat),
        longitude: Number(lon),
        displayName: data.display_name || '',
        road: addr.road || addr.residential || addr.neighbourhood || '',
        suburb: addr.suburb || addr.neighbourhood || addr.quarter || '',
        city: addr.city || addr.town || addr.municipality || addr.village || addr.state_district || '',
        district: addr.state_district || addr.county || addr.city || '',
        state: addr.state || '',
        pinCode: (addr.postcode || '').replace(/\D/g, '').slice(0, 6)
      };
    }
  },

  async searchAddress() {
    const input = document.getElementById('mapSearchInput');
    const resultsBox = document.getElementById('mapSearchResults');
    const query = input ? input.value.trim() : '';

    if (query.length < 2) {
      this.setStatus('Enter at least 2 characters to search a locality.', true);
      return;
    }

    this.setStatus('Searching OpenStreetMap...');
    if (resultsBox) resultsBox.innerHTML = '';

    try {
      let results;
      try {
        results = await window.ApiClient.searchLocality(query);
      } catch {
        const resp = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=5&q=${encodeURIComponent(query)}`,
          { headers: { Accept: 'application/json' } }
        );
        const raw = await resp.json();
        results = (Array.isArray(raw) ? raw : []).map((node) => {
          const addr = node.address || {};
          return {
            latitude: Number(node.lat),
            longitude: Number(node.lon),
            displayName: node.display_name || '',
            road: addr.road || addr.residential || '',
            suburb: addr.suburb || addr.neighbourhood || '',
            city: addr.city || addr.town || addr.village || addr.state_district || '',
            district: addr.state_district || addr.county || '',
            state: addr.state || '',
            pinCode: (addr.postcode || '').replace(/\D/g, '').slice(0, 6)
          };
        });
      }

      if (!results.length) {
        this.setStatus('No matching places found in India. Try another landmark or area.', true);
        return;
      }

      this.setStatus(`Found ${results.length} location(s). Select one or click directly on the map.`);
      if (resultsBox) {
        resultsBox.innerHTML = results
          .map(
            (r, index) => `
            <button type="button" class="map-result-item" data-index="${index}">
              <span class="map-result-pin">📍</span>
              <span>${r.displayName}</span>
            </button>
          `
          )
          .join('');

        resultsBox.querySelectorAll('.map-result-item').forEach((btn) => {
          btn.addEventListener('click', () => {
            const picked = results[Number(btn.dataset.index)];
            if (!picked || picked.latitude == null || picked.longitude == null) return;
            this.selectedLocation = picked;
            if (this.map) {
              this.map.setView([picked.latitude, picked.longitude], 16);
              this.placeMarker(picked.latitude, picked.longitude, false);
            }
            this.setStatus('Location pinned. Click "Confirm Delivery Location" to apply.');
            resultsBox.innerHTML = '';
          });
        });
      }
    } catch {
      this.setStatus('Unable to search map locations right now.', true);
    }
  },

  useCurrentLocation() {
    if (!navigator.geolocation) {
      this.setStatus('Geolocation is not supported by your browser.', true);
      return;
    }

    this.setStatus('Requesting location permission from your browser...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        if (this.map) {
          this.map.setView([latitude, longitude], 16);
        }
        this.placeMarker(latitude, longitude, true);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          this.setStatus(
            'Location permission denied. Please search your locality or click directly on the map.',
            true
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          this.setStatus('Current position unavailable. Please pick your location on the map.', true);
        } else {
          this.setStatus('Location request timed out. Please search or click on the map.', true);
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  },

  confirmSelection() {
    if (!this.selectedLocation || this.selectedLocation.latitude == null) {
      this.setStatus('Please click on the map, search a locality, or use your current location first.', true);
      return;
    }
    this.confirmedLocation = { ...this.selectedLocation };
    this.renderSelectionPreview();
    this.setStatus('Delivery location confirmed!');
    if (typeof this.onConfirmCallback === 'function') {
      this.onConfirmCallback(this.confirmedLocation);
    }
  },

  setStatus(message, isError = false) {
    const statusEl = document.getElementById('mapStatusText');
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.classList.toggle('error', isError);
  },

  renderSelectionPreview() {
    const previewEl = document.getElementById('mapSelectedPreview');
    const confirmBtn = document.getElementById('confirmMapLocationBtn');
    if (!previewEl) return;

    if (!this.selectedLocation) {
      previewEl.innerHTML = '<span class="map-preview-empty">Click on the map or drag the marker to choose your delivery pin.</span>';
      if (confirmBtn) confirmBtn.disabled = true;
      return;
    }

    if (confirmBtn) confirmBtn.disabled = false;
    const isConfirmed =
      this.confirmedLocation &&
      this.confirmedLocation.latitude === this.selectedLocation.latitude &&
      this.confirmedLocation.longitude === this.selectedLocation.longitude;

    previewEl.innerHTML = `
      <div class="map-preview-details">
        <div class="map-preview-title">
          ${isConfirmed ? '✅ Confirmed Location' : '📍 Selected Pin (Not yet confirmed)'}
        </div>
        <div class="map-preview-address">${this.selectedLocation.displayName || 'Custom map pin'}</div>
        <div class="map-preview-coords">
          Lat: ${this.selectedLocation.latitude} • Lng: ${this.selectedLocation.longitude}
        </div>
      </div>
    `;
  }
};

window.MapPicker = MapPicker;
