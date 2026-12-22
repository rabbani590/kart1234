# Kart backend (API)

The backend lives inside the same Next.js app, so it deploys with the site (Vercel
picks it up automatically). Route handlers are in `src/app/api/`, the logic is in
`src/server/`.

- **Login:** phone + 6-digit OTP. The OTP is random, expires in 5 minutes, can be
  used once, allows 5 wrong tries, and can be re-sent after 30 s (max 5 an hour).
  SMS is a **dummy**: the code is printed in the server log and returned in the
  API response as `demoOtp`, and the login box shows it.
- **Session:** signed `kart_session` cookie (httpOnly, 30 days). A mobile app can
  send the `token` from verify-otp as `Authorization: Bearer <token>` instead.
- **Data:** Supabase (Postgres) when `DATABASE_URL` is set. The app creates its
  tables (`kart_users`, `kart_orders`, `kart_stock`, `kart_wallet_txns`) and the
  dummy data (2 customers, 3 past orders, stock for every product) by itself on
  first connect. Without `DATABASE_URL` it falls back to a JSON file
  (`.data/kart-db.json` locally, `/tmp` on Vercel, which resets).
- **Server checks every order:** prices, delivery/handling/late-night/zone fees,
  coupon, tip, store hours (6 AM to 1 AM IST), cash-on-delivery limit and stock.

## Connect Supabase

1. On [supabase.com](https://supabase.com) create a project. Pick the **Mumbai
   (ap-south-1)** region and save the database password it asks for.
2. In the project, click **Connect** (top bar), choose **Transaction pooler** and copy
   the connection string. It looks like
   `postgresql://postgres.abcd1234:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:6543/postgres`.
   Put your database password in place of `[YOUR-PASSWORD]`.
3. In Vercel: project **kart1234** → **Settings** → **Environment Variables**, add
   - `DATABASE_URL` = the string from step 2
   - `KART_SECRET` = any long random text (for example from `openssl rand -hex 32`)
4. Redeploy (Vercel → Deployments → ⋯ → Redeploy). Open `/api/health`: it should say
   `"database":"postgres"`. The tables appear in Supabase's Table Editor after the first request.

Nothing has to be pasted into Supabase's SQL editor; `supabase/schema.sql` is only a copy
for reference. The tables have row level security on with no policies, so Supabase's
public API keys can't read them; only the server (with the password) can.
If you use Vercel's Supabase integration instead, it sets `POSTGRES_URL`, which also works.

## Deploy on Render

`render.yaml` describes the whole service, so Render sets everything up from it. The
Vercel site is not affected and both can use the same Supabase database.

1. On [render.com](https://render.com) sign in with GitHub: **New** → **Blueprint** → pick `kart1234`.
2. Render asks for four values, then deploys. `KART_SECRET` is generated for you.
   - `DATABASE_URL`: the Supabase string (step 2 above, with your password in it)
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the store admin login you want
   - `STAFF_PINS`: packer logins, such as `PK01:4821,PK02:9930`
3. When the deploy is live, open `https://<your-service>.onrender.com/api/health`. It should
   say `"ok":true` and `"database":"postgres"`.

To change a value later: Render → the service → **Environment**. The file uses Render's free
plan, which sleeps after 15 idle minutes, so the next visit is slow to open. Change
`plan: free` in `render.yaml` to a paid plan before real customers use it.

## Env file

`.env.example` lists every setting with blank values. For your own computer copy it to
`.env.local` and fill it in. Git ignores `.env.local`; never put real values in `.env.example`.

## Try it

```bash
npm run dev
npm run test:api           # 26 end-to-end checks against http://localhost:3000
npm run test:accounts      # 48 checks: wallet, khata, family, regular list
```

To run against Postgres locally, start the app with `DATABASE_URL=postgres://...`.

Demo customers: `9876543210` (Ravi, has orders and ₹150 wallet) and `9123456789`.
Any other valid number signs up a new customer. The OTP is always shown on screen.

## Endpoints

| Method | Path | Login | What it does |
|---|---|---|---|
| GET | `/api/health` | | API status |
| POST | `/api/auth/send-otp` | | `{phone}` → `{otpToken, expiresIn, resendIn, demoOtp}` |
| POST | `/api/auth/verify-otp` | | `{phone, otp, otpToken}` → `{user, isNew, token}` + cookie |
| GET | `/api/auth/me` | | `{user}` or `{user: null}` |
| POST | `/api/auth/logout` | | ends the session |
| GET / PATCH | `/api/me` | ✓ | profile (`name`, `email`) and addresses |
| GET / POST | `/api/me/addresses` | ✓ | list / add address |
| PATCH / DELETE | `/api/me/addresses/:id` | ✓ | edit / remove address |
| GET | `/api/me/wallet` | ✓ | Kart wallet balance and history (the family's wallet when in a family) |
| POST | `/api/me/wallet/topup` | ✓ | `{amount, method?}` add money (demo) |
| GET / POST | `/api/me/khata` | ✓ | credit book: status, limit, dues, purchases, payments / ask for one |
| POST | `/api/me/khata/pay` | ✓ | `{amount}` pay by UPI (demo). Cash is recorded by the store |
| GET / PUT | `/api/me/regular-list` | ✓ | monthly list / save it: `{items?: {"12": 2}, addedToCart?: true}` |
| GET / POST / PATCH | `/api/family` | ✓ | your family / create `{name, myName?, members?}` / owner edits `{name?, homeAddress?, newCode?}` |
| POST | `/api/family/join` | ✓ | `{code}`; the owner must have added your phone number first |
| POST | `/api/family/leave` | ✓ | leave; when the owner leaves, the family is deleted |
| POST, PATCH / DELETE | `/api/family/members`, `/api/family/members/:id` | owner | add, edit (`limit` = ₹ a month) or remove a member |
| GET | `/api/family/orders` | ✓ | owner: everyone's orders; members: their own |
| GET | `/api/categories` | | categories with product counts |
| GET | `/api/products` | | `q, category, subcategory, brand, tag, sort, inStock, page, limit` |
| GET | `/api/products/:idOrSlug` | | one product with stock and pack sizes |
| GET | `/api/serviceability` | | `?pincode=521165` or `?lat=&lng=` |
| GET | `/api/coupons` | | all coupons |
| GET | `/api/store` | | open now?, hours, store phone |
| POST | `/api/cart/quote` | | `{items, coupon?, tip?, areaId?}` → the exact bill |
| GET / POST | `/api/orders` | ✓ | your orders / place an order |
| GET | `/api/orders/:id` | ✓ | one order with live status |
| POST | `/api/orders/:id/cancel` | ✓ | cancel before packing; paid orders refund to wallet |
| POST | `/api/orders/:id/issues` | ✓ | `{productId, qty?, kind, note?, photo?}` report a missing, damaged, wrong or expired item within 48 h; up to ₹200 per order is refunded at once |
| GET | `/api/admin/khata` | admin | every khata, requests first |
| PATCH | `/api/admin/khata/:userId` | admin | `{action?: "approve"\|"pause"\|"resume"\|"close", limit?}` |
| POST | `/api/admin/khata/:userId/payments` | admin | `{amount}` cash received at the store |
| POST | `/api/dev/reset` | | back to dummy data (needs `x-reset-key: $KART_RESET_KEY`) |

Errors always look like `{"error": {"code": "otp_wrong", "message": "Incorrect OTP. Tries left: 4"}}`.

Place an order:

```json
POST /api/orders
{
  "items": {"11": 2, "1": 1},
  "addressId": "addr-demo-home",
  "payment": {"kind": "upi", "label": "UPI · PhonePe"},
  "tip": 10,
  "expectedTotal": 137
}
```

`items` can also be `[{"productId": 11, "qty": 2}]`. Instead of `addressId` you can
send `address` (text) and `pincode`. `payment.kind` is one of
`upi, card, netbanking, wallet, kart_wallet, cod, khata` (`wallet` is Paytm, PhonePe and so on;
`kart_wallet` takes the money from the Kart wallet). A family owner can add
`"orderedBy": {"id": "<member id>"}`; members always order as themselves. An order over a limit gets
`409` with code `wallet_low`, `khata_not_active`, `khata_limit` or `family_limit`. If `expectedTotal` doesn't match the
server's bill you get `409 price_changed` with the new quote.

## Settings (environment variables)

| Name | Default | Meaning |
|---|---|---|
| `KART_SECRET` | demo secret | Signs OTP tickets and logins. **Set a long random value on Vercel** (Render generates it). |
| `OTP_MODE` | `demo` | `sms` stops returning the OTP to the browser (needs a real SMS provider in `src/server/sms.ts`) |
| `DATABASE_URL` | unset | Supabase / Postgres connection string (transaction pooler, port 6543). `POSTGRES_URL` also works. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | demo login | Store admin login. **Set both on a live site**, because the demo login is public in this repo. |
| `STAFF_PINS` | demo PIN | Packer logins as `ID:PIN`, comma separated |
| `PAYMENTS_MODE` | demo | `live` turns off pretend wallet top-ups and khata UPI payments. **Set it before real customers use the site**, until a payment gateway is connected. |
| `KART_DATA_FILE` | see above | Where the JSON data is saved when there is no database |
| `KART_RESET_KEY` | unset | Turns on `POST /api/dev/reset`, which **erases all data**. Leave unset on a live site. |
| `NEXT_PUBLIC_SITE_URL` | the Render address on Render, else the Vercel one | Public address for the sitemap and share previews. Read at build time, so redeploy after changing it. |

The optional mobile app and WhatsApp settings (`FIREBASE_*`, `APP_*`, `WHATSAPP_*`) are explained in `.env.example`.

## Going live (not done yet)

1. Real SMS: add MSG91 / Twilio / Fast2SMS in `src/server/sms.ts`, set `OTP_MODE=sms`.
2. Real database: done (Supabase), once `DATABASE_URL` is set on Vercel.
3. Real payments (Razorpay/Cashfree): payment is still simulated in the browser.
4. Move the store admin, packer, khata and store settings onto the API. They still
   save in the browser, so admin price changes and admin-added products are not
   known to the server (orders with admin-added products stay on that device only).
