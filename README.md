# DineQR BD — Multi-Tenant Restaurant Table QR Ordering & Bangladeshi Payment System

A full-stack **Next.js (App Router) + TypeScript + Tailwind CSS + PostgreSQL (Prisma)** platform where restaurants can register, manage their menus, generate printable Table QR codes, track live kitchen orders, respond to waiter calls, and accept post-meal table payments via **bKash, Nagad, Bangla QR, Rocket, Upay, SSLCommerz (Visa/Mastercard/AMEX/Nexus), Digital Wallets, and Cash**.

---

## Key Features

### 1. Customer Table QR Experience (`/r/[slug]/table/[tableId]`)
- **Table-Specific QR Code**: Every dining table has its own QR URL (e.g. `/r/sultans-lounge/table/T1`).
- **Categorized Interactive Menu**: Search dishes, filter by category or popularity, choose spice levels (`Mild`, `Medium`, `Naga Spicy`), and add kitchen notes.
- **Multi-Round Table Tab**: Customers can order **Round 1** (starters/mains), track live kitchen progress (`Sent to Kitchen` → `Cooking` → `Ready` → `Served`), and order **Round 2 / Round 3** (drinks, desserts, extra naan) anytime during their meal on the same combined tab.
- **"Call Waiter" Quick Service Bell**: Request water, extra cutlery/tissues, table cleaning, or call a waiter with one tap.
- **Post-Meal Bill Split, Tip & Bangladeshi Payment Gateways**:
  - Itemized combined bill + VAT + Service Charge.
  - **Bill Splitter**: Divide the total bill equally among 1–12 guests (`৳ per person`).
  - **Tip Calculator**: `No Tip`, `5%`, `10%`, or custom `৳` amount.
  - **Interactive Checkout Gateways**:
    - **bKash** (3-step Wallet Number → OTP → PIN checkout)
    - **Nagad** (Merchant tokenized checkout)
    - **Bangla QR** (Dynamic EMVCo/NPSB QR code generated for the exact bill amount)
    - **DBBL Rocket & Upay**
    - **SSLCommerz Cards & Digital Wallet** (Visa, Mastercard, AMEX, DBBL Nexus)
    - **Cash at Table** (Alerts waiter on dashboard to collect cash)
  - **Official Digital Receipt** with Transaction ID & print/PDF support.

### 2. Restaurant Backend Dashboard (`/dashboard` & `/register`)
- **Multi-Tenant Onboarding (`/register`)**: Register any new restaurant and automatically provision starter categories, dishes, and 4 QR tables.
- **Live Kitchen & Waiter Order Board**: Real-time order queue (`PENDING` → `PREPARING` → `READY` → `SERVED`) and active table tab monitor.
- **Printable Table QR Generator**: Create tables, preview printable table tent cards, download QR PNGs, or print all cards at once.
- **Menu & Category Builder**: Add categories, add dishes with `৳` BDT pricing, toggle **In Stock / Sold Out** in one click.
- **Waiter Service Bell Queue**: Acknowledge and resolve live customer requests from tables.
- **Payment Gateway & Tax Settings**: Configure bKash, Nagad, Rocket, Bangla QR, SSLCommerz credentials, VAT %, Service Charge %, and Guest Wi-Fi.

### 3. Online Pickup & Delivery (`/r/[slug]/order`)
People outside the restaurant can order without scanning a table QR code.
- **Storefront** (`/r/<slug>/order`): choose **Pickup** or **Delivery**, browse the menu, check out
  with name, phone and (for delivery) address. Pay **cash** (at the counter / on delivery) or
  **online** with the same bKash / Nagad / Bangla QR / card checkout as tables.
- **Live tracking** (`/r/<slug>/order/<id>?t=<token>`): Placed → Cooking → Ready → (On the way) →
  Done, with ETA. Customers can cancel while the order is still waiting for acceptance. Recent
  orders and checkout details are remembered on the customer's device.
- **Dashboard → Online Orders**: every order must be **accepted** (or rejected with a reason) before
  cooking. A chime and a "new" badge flag new orders. Staff then mark Ready → Out for delivery →
  Delivered / Picked up; completing a cash order records the cash as collected. Rejected orders
  that were paid online are flagged **Refund due**. Shareable order link and printable QR included.
- **Dashboard → Settings → Online Ordering**: turn Pickup (on by default) and Delivery (off by
  default) on or off, pause all online orders, and set ETAs, delivery fee, minimum delivery order,
  free-delivery threshold and the delivery area shown to customers.
- Pricing: food subtotal + VAT + delivery fee. No service charge or tip on online orders. Online
  and table orders share one order sequence (`ORD-1046`, `PU-1047`, `DL-1048`).

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure `.env`** (copy from `.env.example`)
   - `DATABASE_URL` and `DIRECT_URL`: your PostgreSQL connection strings. Locally both can be
     the same URL. On Neon/Supabase use the pooled URL for `DATABASE_URL` and the direct one for
     `DIRECT_URL` (examples in `.env.example`).
   - `AUTH_SECRET`: a random string of at least 32 characters, used to sign dashboard sessions:
     ```bash
     node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
     ```

3. **Create the tables and seed the demo restaurant**
   ```bash
   npm run db:deploy   # applies prisma/migrations
   npm run db:seed     # local databases only, see below
   ```
   Re-running the seed resets only the demo restaurant. To change the schema later, edit
   `prisma/schema.prisma` and run `npm run db:migrate -- --name <change>`.

4. **Run the development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

### Demo
- Dashboard: `/register?mode=login` with **admin@sultanslounge.bd / demo1234**
- Customer table: `/r/sultans-lounge/table/T1?k=sultans-demo-t1`
- Online pickup & delivery: `/r/sultans-lounge/order` (the demo has delivery enabled and two sample online orders)

---

## Security model

- **Restaurant staff** sign in with email and password (bcrypt-hashed). The session is a signed,
  httpOnly, `SameSite=Lax` cookie. `/dashboard` and every staff API are scoped to the signed-in
  restaurant, so one restaurant can never read or change another's data.
- **Guests** don't log in. Each table has a secret `qrToken` embedded in its printed QR code
  (`/r/<slug>/table/<no>?k=<token>`). Anyone can browse a menu, but placing orders, calling a
  waiter, seeing the running tab and paying all require the token. Re-print a table's QR card if
  you think its code has leaked.
- **Prices are computed on the server** from the menu. The client only sends item ids and quantities.
- **Cash** requested by a guest flags the table for a waiter; only staff can mark a tab as paid.
- **Online orders** have no table token, so they are protected differently: rate limits per IP and
  per phone number, at most 3 unfinished orders per phone per restaurant, and every order needs
  staff to accept it before cooking. Each order gets a secret tracking token; without it nobody can
  see the customer's address or phone.
- Login, registration, ordering, the waiter bell and payments are rate-limited (in memory, per
  server process).

> **Not production-ready yet:** online payments (bKash, Nagad, Bangla QR, SSLCommerz) are still
> simulated. Nothing is verified with a gateway, so do not take real orders until the gateway
> integration lands.

---

## Deploying to Vercel

1. **Create a hosted Postgres in Singapore** (Neon `ap-southeast-1` or Supabase Singapore).
   Functions are pinned to Vercel's `sin1` region in `vercel.json`, the closest to Bangladesh,
   so the database must be in the same region.
2. **Create the tables** from your machine, using the hosted *direct* URL:
   ```bash
   # bash / Git Bash
   DATABASE_URL="<direct url>" DIRECT_URL="<direct url>" npm run db:deploy
   ```
   ```powershell
   # PowerShell
   $env:DATABASE_URL="<direct url>"; $env:DIRECT_URL="<direct url>"; npm run db:deploy
   ```
   (Variables set in the shell take precedence over `.env`. In PowerShell, close the window
   afterwards so later commands don't keep pointing at production.)
   Run `db:deploy` again whenever you add a migration, before deploying the code that needs it.
   Migrations are deliberately not run during the Vercel build, so a preview deployment can
   never change the production schema.
3. **Push the code to GitHub and import it in Vercel.** No build settings are needed:
   `postinstall` runs `prisma generate`, so Vercel's dependency cache can't leave a stale client.
4. **Set environment variables** in Vercel → Settings → Environment Variables, for
   Production *and* Preview:
   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | pooled connection string |
   | `DIRECT_URL` | direct connection string |
   | `AUTH_SECRET` | a **new** random string (don't reuse your local one) |
   | `APP_TIMEZONE` | `Asia/Dhaka` |
   | `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | optional, recommended (see below) |
5. **Attach your custom domain before any restaurant prints QR cards.** QR codes contain the
   domain they were generated on, so cards printed from a `*.vercel.app` URL stop working
   when you switch domains.

### Things to know
- **Demo data:** `npm run db:seed` refuses to run against a non-local database because the
  demo login (`demo1234`) and table tokens are public. Set `ALLOW_DEMO_SEED=true` only if
  you want a public demo restaurant there.
- **Rate limiting:** add a free Upstash Redis database and set its REST URL and token.
  Without it, limits are kept per serverless instance and are easy to bypass.
- **Deployment Protection:** Vercel protects preview URLs with a login by default, so
  customers can't scan QR codes printed from a preview deployment. Use the production domain.
- **Plan:** Vercel's Hobby plan is for non-commercial use. A paid restaurant service needs Pro.
- **Polling:** the table page and dashboard poll every 4–5 seconds, but only while visible.
  Each poll is a function invocation plus a few queries, so watch usage as restaurants grow.
  Real-time push is planned.

