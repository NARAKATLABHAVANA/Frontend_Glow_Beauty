# Glow Beauty Store — Frontend (HTML, CSS, JavaScript + Vite)

Modular HTML5, CSS3, and Vanilla ES6 JavaScript storefront and dark-theme admin dashboard bundled with **Vite**.

## Directory Layout
- `index.html` — Customer storefront in a light rose-pink, beige & white beauty palette.
- `admin.html` — Standalone dark-theme Administrator Command Center.
- `package.json` & `vite.config.js` — Multi-page Vite configuration (`index.html` + `admin.html`, `/api` proxy to `localhost:8080`).
- `src/main.js` & `src/admin-main.js` — Vite ES module entry points.
- `src/services/api.js` — Centralized REST client communicating with Spring Boot (`http://localhost:8080/api`).
- `src/utils/validation.js` — Strict `+91` 10-digit Indian mobile & 6-digit PIN validators.
- `src/components/` — Reusable UI modules (`products.js`, `cart.js`, `addressBook.js`, `mapPicker.js`).
- `src/pages/storefront.js` — Customer navigation, live search suggestions, shelves, filters, checkout OTP flow, and account hub.
- `src/admin/admin.js` — Real-DB SVG charts, products, categories, inventory, orders, customers, payments, reviews, coupons, CSV reports & settings.
- `src/styles/` — `style.css`, `responsive.css` (customer light theme), `admin.css` (admin dark theme).

## Run Locally with Vite
```powershell
npm install
npm run dev
```
Then open:
- **Customer Storefront:** `http://127.0.0.1:5173/index.html`
- **Admin Dashboard:** `http://127.0.0.1:5173/admin.html`

Production bundle:
```powershell
npm run build
```
