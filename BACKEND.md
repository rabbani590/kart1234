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
| GET | `/api/me/wallet` | ✓ | Kart wallet balance and history |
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
`upi, card, netbanking, wallet, cod, khata`. If `expectedTotal` doesn't match the
server's bill you get `409 price_changed` with the new quote.

## Delivery rider API

For the delivery boy app. The store admin adds riders; each gets an ID (`RD04`) and a PIN.
Login gives a `kart_rider` cookie and a `token` for `Authorization: Bearer <token>` (7 days).
Demo riders `RD01` to `RD03` (PIN `1234`) work only while `ADMIN_PASSWORD` is not set.

| Method | Path | What it does |
|---|---|---|
| POST | `/api/rider/login` | `{riderId, pin}` → `{token, rider}`; locks for 5 min after 5 wrong PINs |
| POST | `/api/rider/logout` | `{deviceToken?}`; also goes offline |
| GET / PATCH | `/api/rider/me` | profile and cash in hand / `{online: true}` to get orders |
| POST | `/api/rider/devices` | `{token, platform, lang?}` phone for push messages |
| POST | `/api/rider/location` | `{lat, lng}`, every 10 to 20 s while carrying an order |
| GET | `/api/rider/orders` | `{online, active, available}` |
| GET | `/api/rider/orders/:id` | one of the rider's orders |
| POST | `/api/rider/orders/:id/accept` | first rider gets it, the next gets `409 taken`; 3 at a time |
| POST | `/api/rider/orders/:id/pass` | refuse, or give back before pickup |
| POST | `/api/rider/orders/:id/at-store`, `/pickup`, `/arrived` | steps; pickup needs a packed order |
| POST | `/api/rider/orders/:id/deliver` | `{code, collected?: "cash" or "upi"}`; `noCodeReason` instead of the code is shown to the admin |
| POST | `/api/rider/orders/:id/fail` | `{reason}`; the admin then reassigns or cancels with refund |
| GET | `/api/rider/earnings`, `/api/rider/history` | pay, tips, last 7 days / delivered orders |
| GET / POST | `/api/admin/riders` | admin: list / add `{name, phone, vehicle?, pin}` |
| PATCH | `/api/admin/riders/:id` | admin: `{name, phone, vehicle, pin, active}` |
| POST | `/api/admin/riders/:id/deposits` | admin: `{amount}` cash handed in |
| PUT | `/api/admin/orders/:id/rider` | admin: `{riderId}`, or `null` to put it back on offer |
| GET | `/api/orders/:id/rider` | customer: the rider and live location |

Riders see an order once the store accepts it, and the customer's name, phone and address only
between accepting and delivering. The customer gets a 4-digit `deliveryCode` in the order and in
the "Out for delivery" message. Trip pay is ₹25 plus ₹6 per km (`src/server/rider-orders.ts`).
Test with `npm run test:rider`.

## Settings (environment variables)

| Name | Default | Meaning |
|---|---|---|
| `KART_SECRET` | demo secret | Signs OTP tickets and logins. **Set a long random value on Vercel** (Render generates it). |
| `OTP_MODE` | `demo` | `sms` stops returning the OTP to the browser (needs a real SMS provider in `src/server/sms.ts`) |
| `DATABASE_URL` | unset | Supabase / Postgres connection string (transaction pooler, port 6543). `POSTGRES_URL` also works. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | demo login | Store admin login. **Set both on a live site**, because the demo login is public in this repo. |
| `STAFF_PINS` | demo PIN | Packer logins as `ID:PIN`, comma separated |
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
