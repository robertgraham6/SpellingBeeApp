# Spelling Bee Trainer — Deployment Guide

A React/Vite web application for practicing spelling bee words with audio, flashcards, word lists, and per-child progress tracking backed by Supabase.

---

## 1. Prerequisites

- **Node.js (LTS)** installed from [nodejs.org](https://nodejs.org/) (verify with `node -v` in Command Prompt or PowerShell).
- A **Supabase project** ([supabase.com/dashboard](https://supabase.com/dashboard)).
- *(Optional, for custom domain access from a Windows PC)* **Cloudflare Tunnel (`cloudflared`)** configured for your domain.

---

## 2. Database Setup (New Supabase Projects Only)

Skip this section if your Supabase project already has the tables and functions installed.

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste and run the contents of `schema.sql` (from this root folder).
3. Add your admin email to `app_config`:
   ```sql
   INSERT INTO app_config (admin_email) VALUES ('your-admin@example.com');
   ```
   *(If upgrading an older schema that is missing the `homonym` column, `allowable_spellings`, or `flush_history_batch`, run `add_homonym_support.sql` / `add_flush_history_batch.sql` instead.)*

---

## 3. Where to Find Your `.env` Values

Do **not** leave `.env` blank. You need two values from Supabase:

1. Open your project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. Click **Project Settings** (the gear icon in the bottom-left sidebar).
3. **`VITE_SUPABASE_URL`**:
   - Click **Data API** and copy the **Project URL** (example: `https://abcdefghijklmno.supabase.co`).
4. **`VITE_SUPABASE_ANON_KEY`**:
   - Click **API Keys** (or **API**) and copy the **`anon` / `public`** key (or **Publishable** key).
   - *Never use the `service_role` / secret key here.*
5. **`VITE_AUDIO_BASE_URL`**:
   - Keep `https://spellingbeetest.online`, or set it to your own domain/URL if you self-host the `.mp3` audio files.
6. **`AUDIO_DIR`** *(optional)*:
   - Only needed if you run the built-in server (`npm start`) and want it to serve `.mp3` files from a local folder (example on Windows: `C:\SpellingBee\audio`).

---

## 4. Configure & Build (Windows)

### Easiest Option: Guided Setup
From the root project folder (`SpellingBeeApp`, **not** inside `app\`):
- Double-click **`setup-windows.bat`**, **or**
- Open Command Prompt / PowerShell in the root folder and run:
  ```powershell
  npm install
  npm run setup
  ```
The setup script prompts you for the Supabase URL and Anon Key, saves `.env` for you, installs any missing packages, and builds the production app into `dist\`.

### Manual Option
1. Copy `.env.example` to `.env` in the root folder and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. Run:
   ```powershell
   npm install
   npm run build
   ```
*(Note: Always run `npm install`, not `npm run install`. If you ever edit `.env`, run `npm run build` again because Vite bakes `VITE_*` variables into `dist\` at build time.)*

---

## 5. Run & Expose the App

### Option A: Hosting on a Windows Machine with Cloudflare Tunnel
Both the app server **and** `cloudflared` must run at the same time (otherwise visitors see a `502 Bad Gateway` error):

1. **Terminal 1 — Start the app server** (from the root folder):
   - Double-click **`start-windows.bat`**, or run:
     ```powershell
     npm start
     ```
   - Confirm `http://localhost:3000` loads in your browser.
2. **Terminal 2 — Start Cloudflare Tunnel**:
   - Using a local tunnel config:
     ```powershell
     cloudflared tunnel list
     cloudflared tunnel run YOUR_TUNNEL_NAME
     ```
   - Or using a Cloudflare Zero Trust dashboard token:
     ```powershell
     cloudflared tunnel run --token YOUR_TUNNEL_TOKEN
     ```
   - Verify your tunnel's public hostname target points to `http://localhost:3000`.
   - *(Optional)* Run `cloudflared service install` in an **Administrator** Command Prompt so the tunnel starts automatically in the background.

### Option B: Uploading to a Web Server (Nginx / Apache / Caddy)
Upload everything inside the generated **`dist\`** folder to your server's web root, and configure SPA fallback to `index.html` so direct links/refreshes on `/home`, `/login`, `/review`, `/practice`, and `/spellingbeetest` do not return `404`:

- **Nginx:**
  ```nginx
  location / {
    try_files $uri $uri/ /index.html;
  }
  ```
- **Apache (`.htaccess` inside web root):**
  ```apache
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
  ```
- **Caddy:**
  ```caddy
  try_files {path} /index.html
  file_server
  ```

---

## 6. Configure Supabase Auth URLs for Your Domain

Before signing in from your live domain (especially with Google Sign-In):

1. Go to **Supabase Dashboard → Authentication → URL Configuration**.
2. Set **Site URL** to your live domain (e.g. `https://spellingbeetest.online`).
3. Under **Redirect URLs**, add:
   - `https://spellingbeetest.online/login`
   - `https://spellingbeetest.online/**`
4. If using **Google OAuth** in Google Cloud Console:
   - Add `https://spellingbeetest.online` to **Authorized JavaScript origins**.
   - Confirm `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` is in **Authorized redirect URIs**.

---

## 7. Updating After Code Changes

Whenever you download updated source code or change `.env`:
```powershell
npm install
npm run build
```
Then restart `npm start` (or re-upload `dist\` if hosting on another server).
