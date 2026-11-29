# HEY LABS — AI Voice Studio

**HEY LABS** is a multi-voice AI Text-to-Speech studio featuring **27 studio voices**, automatic expressive `[tag]` directing, **Voice Gallery** demos, **WAV** audio downloads, Google + Email/Password sign-in, **Stripe Checkout** + **NayaPay (`03035265794`)** billing, and an Admin IP moderation console.

---

## Quick Start (Download from GitHub & Run Locally)

### 1. Prerequisites
- Install **Node.js 20+** from [nodejs.org](https://nodejs.org/)
- Get a **Gemini API Key** from [aistudio.google.com/apikey](https://aistudio.google.com/apikey)

### 2. Configure `.env`
Copy `.env.example` to `.env` and add your Gemini API key:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
STRIPE_SECRET_KEY=""
```

> **Note:** Never commit `.env` to GitHub (`.gitignore` already excludes `.env*`).

### 3. Start the App

**Windows:**
Double-click `start.bat` (or run `npm install` then `npm run dev` in Terminal).

**Mac / Linux:**
```bash
chmod +x start.sh
./start.sh
```

**Or manually on any OS:**
```bash
npm install
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## Deploy Live from GitHub (Render / Cloud Run / Railway)

Because HEY LABS protects your API keys on a Node.js backend (`server.ts`), deploy it on a Node host connected to your GitHub repository (not static GitHub Pages).

- **Render (1-Click Blueprint):** Connect your GitHub repo on [render.com](https://render.com/) — `render.yaml` configures build & start automatically.
- **Docker / Google Cloud Run / Railway:** Connect your GitHub repo using the included `Dockerfile`.
- **Manual Build & Start Commands:**
  - Build: `npm install && npm run build`
  - Start: `NODE_ENV=production npx tsx server.ts`
- **Environment Variables on Host:**
  - `GEMINI_API_KEY` (required)
  - `APP_URL` = your live HTTPS URL (for Stripe redirects & `/sitemap.xml`)
  - `STRIPE_SECRET_KEY` (optional, for international Stripe card checkout)

### Important Post-Deploy Step for Google Sign-In
Open **Firebase Console** (`gen-lang-client-0931069899`) → **Authentication** → **Settings** → **Authorized domains** and add your live domain (or `localhost` for local testing).

---

## Admin & Payments
- **Free Unlimited Owner & Admin Console:** `hushpixel7@gmail.com` (Google Sign-In)
- **Plans:** Starter (`$1.00/mo · 30,000 credits`) & Pro (`$11.99/mo · 90 credits`)
- **Payment Methods:** International **Stripe Checkout** (`STRIPE_SECRET_KEY`) and direct **NayaPay (`03035265794`)** transfer verification inside **HEY LABS Admin**
- **SEO Endpoints:** `/robots.txt` and `/sitemap.xml` are served automatically
