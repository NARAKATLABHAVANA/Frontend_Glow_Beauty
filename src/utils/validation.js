/**
 * Glow Beauty Store - Reusable Form & Indian Input Validators
 * Provides strict +91 10-digit Indian mobile validation and 6-digit PIN code validation.
 */

const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;
const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;

const Validators = {
  sanitizeDigits(value, maxLength) {
    const digitsOnly = String(value || '').replace(/\D/g, '');
    return maxLength ? digitsOnly.slice(0, maxLength) : digitsOnly;
  },

  validateIndianMobile(digits) {
    const clean = this.sanitizeDigits(digits, 10);
    if (!clean) {
      return { valid: false, value: clean, message: 'Mobile number is required.' };
    }
    if (clean.length !== 10) {
      return { valid: false, value: clean, message: 'Enter exactly 10 digits after +91.' };
    }
    if (!INDIAN_MOBILE_REGEX.test(clean)) {
      return {
        valid: false,
        value: clean,
        message: 'Enter a valid 10-digit Indian mobile number (starting with 6, 7, 8, or 9).'
      };
    }
    return { valid: true, value: clean, message: '' };
  },

  validatePinCode(pin) {
    const clean = this.sanitizeDigits(pin, 6);
    if (!clean) {
      return { valid: false, value: clean, message: 'PIN code is required.' };
    }
    if (clean.length !== 6) {
      return { valid: false, value: clean, message: 'PIN code must be exactly 6 numeric digits.' };
    }
    if (!INDIAN_PIN_REGEX.test(clean)) {
      return { valid: false, value: clean, message: 'Invalid Indian PIN code (cannot start with 0).' };
    }
    return { valid: true, value: clean, message: '' };
  },

  /**
   * Enforces numeric-only input capped at 10 digits with live validation hint.
   */
  bindIndianMobileInput(inputEl, errorEl) {
    if (!inputEl) return;

    const enforce = () => {
      const sanitized = Validators.sanitizeDigits(inputEl.value, 10);
      if (inputEl.value !== sanitized) {
        inputEl.value = sanitized;
      }
      if (errorEl) {
        if (!sanitized) {
          errorEl.textContent = '';
          inputEl.classList.remove('input-invalid');
        } else {
          const check = Validators.validateIndianMobile(sanitized);
          errorEl.textContent = check.valid ? '' : check.message;
          inputEl.classList.toggle('input-invalid', !check.valid);
        }
      }
    };

    inputEl.addEventListener('input', enforce);
    inputEl.addEventListener('paste', () => setTimeout(enforce, 0));
    inputEl.addEventListener('keypress', (e) => {
      if (!/[0-9]/.test(e.key) || inputEl.value.length >= 10) {
        e.preventDefault();
      }
    });
  },

  /**
   * Enforces numeric-only input capped at 6 digits and triggers callback when 6 digits are reached.
   */
  bindPinCodeInput(inputEl, errorEl, onSixDigits) {
    if (!inputEl) return;
    let lastLookupPin = '';

    const enforce = () => {
      const sanitized = Validators.sanitizeDigits(inputEl.value, 6);
      if (inputEl.value !== sanitized) {
        inputEl.value = sanitized;
      }

      if (sanitized.length < 6) {
        lastLookupPin = '';
      }

      if (errorEl) {
        if (!sanitized) {
          errorEl.textContent = '';
          inputEl.classList.remove('input-invalid');
        } else if (sanitized.length === 6) {
          const check = Validators.validatePinCode(sanitized);
          errorEl.textContent = check.valid ? '' : check.message;
          inputEl.classList.toggle('input-invalid', !check.valid);
          if (check.valid && typeof onSixDigits === 'function' && lastLookupPin !== sanitized) {
            lastLookupPin = sanitized;
            onSixDigits(sanitized);
          }
        } else {
          errorEl.textContent = 'Enter 6-digit Indian PIN code.';
          inputEl.classList.remove('input-invalid');
        }
      } else if (sanitized.length === 6 && INDIAN_PIN_REGEX.test(sanitized) && typeof onSixDigits === 'function') {
        if (lastLookupPin !== sanitized) {
          lastLookupPin = sanitized;
          onSixDigits(sanitized);
        }
      }
    };

    inputEl.addEventListener('input', enforce);
    inputEl.addEventListener('paste', () => setTimeout(enforce, 0));
    inputEl.addEventListener('keypress', (e) => {
      if (!/[0-9]/.test(e.key) || inputEl.value.length >= 6) {
        e.preventDefault();
      }
    });
  }
};

window.Validators = Validators;
