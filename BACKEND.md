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
- **Data:** dummy data (2 customers, 3 past orders, stock for every product) in one
  JSON store (`src/server/db.ts`). Saved to `.data/kart-db.json` locally, `/tmp` on
  Vercel (Vercel clears it now and then, so it goes back to the dummy data).
- **Server checks every order:** prices, delivery/handling/late-night/zone fees,
  coupon, tip, store hours (6 AM to 1 AM IST), cash-on-delivery limit and stock.

## Try it

```bash
npm run dev
npm run test:api           # 26 end-to-end checks against http://localhost:3000
```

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

## Settings (environment variables)

| Name | Default | Meaning |
|---|---|---|
| `KART_SECRET` | demo secret | Signs OTP tickets and logins. **Set a long random value on Vercel.** |
| `OTP_MODE` | `demo` | `sms` stops returning the OTP to the browser (needs a real SMS provider in `src/server/sms.ts`) |
| `KART_DATA_FILE` | see above | Where the JSON data is saved |
| `KART_RESET_KEY` | unset | Turns on `POST /api/dev/reset` |

## Going live (not done yet)

1. Real SMS: add MSG91 / Twilio / Fast2SMS in `src/server/sms.ts`, set `OTP_MODE=sms`.
2. Real database: replace `src/server/db.ts` (Postgres/Supabase/Firebase). Nothing else
   reads the JSON directly. Until then Vercel data resets and each server copy has its own.
3. Real payments (Razorpay/Cashfree): payment is still simulated in the browser.
4. Move the store admin, packer, khata and store settings onto the API. They still
   save in the browser, so admin price changes and admin-added products are not
   known to the server (orders with admin-added products stay on that device only).
