# Deploying Spelling Bee Trainer (Windows Guide)

## 1. Prerequisites
- Install **Node.js (LTS)** from https://nodejs.org/
- Have your **Supabase project** ready (if it is a brand-new Supabase project, run `schema.sql` in **Supabase Dashboard → SQL Editor** and insert your admin email into `app_config`).

---

## 2. Where to Get the `.env` Values
1. Sign in at https://supabase.com/dashboard and open your project.
2. Click **Project Settings** (the gear icon at the bottom-left).
3. **Project URL** (`VITE_SUPABASE_URL`):
   - Open **Data API** and copy the **Project URL** (example: `https://abcdefghijklmno.supabase.co`).
4. **Anon / Public Key** (`VITE_SUPABASE_ANON_KEY`):
   - Open **API Keys** (or **API**) and copy the **`anon` / `public`** key (or **Publishable** key).
   - *Do not use the `service_role` / secret key.*
5. **Audio Base URL** (`VITE_AUDIO_BASE_URL`):
   - Keep `https://spellingbeetest.online`, or set it to your own server URL if self-hosting `.mp3` files.

---

## 3. One-Step Setup & Build (Windows)
- **Option A (Double-click):** Double-click `setup-windows.bat` in the project folder. It will ask you to paste your Supabase URL and Anon Key, create `.env`, install packages, and build the site into `dist\`.
- **Option B (Command Prompt / PowerShell):**
  ```powershell
  npm install
  npm run setup
  ```

---

## 4. Run or Upload the Built Site
- **Run directly on your Windows machine / server (e.g., behind Cloudflare Tunnel):**
  - Double-click `start-windows.bat` (or run `npm start`).
  - The app listens on `http://localhost:3000` with full SPA routing and optional local `AUDIO_DIR` support.
- **Upload to another web host (Nginx / Apache / Caddy / Cloudflare Pages):**
  - Upload everything inside the generated `dist\` folder.
  - Ensure your web server falls back unknown routes (like `/home`, `/login`, `/review`, `/practice`) to `index.html`.

---

## 5. Supabase Auth URLs for Your Domain
In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://yourdomain.com`
- **Redirect URLs:** add `https://yourdomain.com/login` and `https://yourdomain.com/**`
