# R.P. Builders Pvt. Ltd. — Hostinger Unlimited All-in-One Deployment Guide

This platform combines **three systems on ONE domain and ONE Hostinger Unlimited Web Hosting plan** (no separate Render, no VPS required):

| Route | Purpose | Access |
|---|---|---|
| `/` | Public Construction Company Website (Chandranigahapur, Rautahat) | Public |
| `/login` | Unified Staff Login Portal (no default password displayed) | Staff |
| `/portal` | Workspace Switcher (ERP Accounting vs Website CMS) | Authenticated |
| `/cms` | Website CMS Studio (edit 100% of website content, photos & quote inbox) | Manager / Super Admin |
| `/erp` | Construction Accounting ERP (Day Book, Vouchers, Past FY Import, Sites, Reports, Print) | Authenticated |

---

## Step 1: Create a MySQL Database in Hostinger hPanel

1. Log in to **Hostinger hPanel** → open your website → **Databases → Management**.
2. Create a new MySQL database:
   - Database name (e.g. `u123456789_rpbuilders`)
   - Database username (e.g. `u123456789_rpuser`)
   - Strong password — save it!
3. Keep the host as `localhost` and port `3306`.
4. **Auto-Setup:** When the Node.js app starts for the first time, it **automatically** creates all ERP + CMS tables and seeds the initial R.P. Builders Rautahat website content.
   *(If you prefer manual import, open phpMyAdmin and import `rp-builders-server/database/schema.sql` — CMS tables will still auto-create on boot.)*

---

## Step 2: Deploy the Node.js Web App (Hostinger Unlimited Plan)

1. In Hostinger hPanel → **Websites → Add Website / Deploy Node.js Web App**.
2. Connect your GitHub repository (`SidL340/rpbuilders`, branch `main`) — OR upload a ZIP of the repository (excluding `node_modules`).
3. Configure build & start settings:
   - **Node.js Version:** `20.x` or `22.x`
   - **Install / Build Command:** `npm run build`
   - **Start Command:** `npm start`
   - **Entry File:** `rp-builders-server/server.js`
4. Add **Environment Variables** in hPanel (same keys as `rp-builders-server/.env.example`):
   ```env
   NODE_ENV=production
   DB_ENGINE=mysql
   JWT_SECRET=<generate a long random 32+ character string>
   JWT_EXPIRES_IN=7d
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=<your Hostinger MySQL user>
   DB_PASSWORD=<your Hostinger MySQL password>
   DB_NAME=<your Hostinger MySQL database name>
   DB_SSL=false
   ```
   *(Do **not** hardcode or commit `.env` passwords to GitHub!)*
5. Click **Deploy**. Hostinger builds the React frontend (`rp-builders-client` → synced into `rp-builders-server/public`), installs backend dependencies, connects MySQL, initializes all tables, and serves everything over free HTTPS/SSL.

---

## Step 3: Verify After Launch

1. Open `https://your-domain.com/api/health` → confirm `{ "status": "OK", "dbEngine": "mysql", "dbStatus": "connected" }`.
2. Open `https://your-domain.com/` → verify the public R.P. Builders website loads cleanly on desktop & mobile.
3. Click **Staff Portal (ERP & CMS Login)** (`/login`) and sign in with your admin account.
4. Change your admin password immediately from **ERP → Settings → Password (पासवर्ड)**.
5. Open **Website CMS Studio (`/cms`)** → **Brand, Contact & SEO** and fill in your official:
   - Chandranigahapur ward/street address & Registered Gaur office address
   - Official phone, WhatsApp & email
   - PAN / VAT number & Contractor license class
   - Verify which documented public tenders/projects to mark as **Completed** vs **Ongoing**, and upload real site photographs!
   *(Saving Brand/Contact in CMS automatically syncs your ERP A4 print letterheads too.)*

---

## Step 4: Backups & Uploaded Images

- **Images uploaded in CMS** are stored inside `rp-builders-server/uploads/cms/`. Include this folder in your regular backups.
- **Database backups** are managed directly from **Hostinger hPanel → Backups** or **phpMyAdmin → Export** (recommended weekly).
- **Important Security Note:** Never upload `.env` or `rp-builders-server/data/*.db` files to a public GitHub repository.
- **Fast Hostinger Builds:** The build pipeline automatically skips the desktop Electron binary download and omits native SQLite compilation (`better-sqlite3` is optional) when deploying with MySQL in production.
- **Note on Hostinger hPanel "No Node.js Web App" option:** If your specific Hostinger plan only shows PHP/HTML hosting (some older shared tiers), upgrade/enable **Node.js Web App** in hPanel (available on Hostinger Business/Unlimited/Cloud Node.js hosting) — the exact same single-plan deployment works with no separate Render server needed.
