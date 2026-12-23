# Pakkinti Basket backend (API)

The backend lives inside the same Next.js app, so it deploys with the site (Vercel
picks it up automatically). Route handlers are in `src/app/api/`, the logic is in
`src/server/`.

- **Login:** phone + 6-digit OTP. The OTP is random, expires in 5 minutes, can be
  used once, allows 5 wrong tries, and can be re-sent after 30 s (max 5 an hour).
  With the `MESSAGECENTRAL_*` keys the code is texted by Message Central. Without
  them it is returned in the API response as `demoOtp`, and the login box shows it.
- **Google login:** "Continue with Google" (`src/server/google.ts`) on the website and in the
  customer app. The first time the customer also proves their phone number with one SMS code; the
  Google account is then linked to that number's account (`kart_identities`), and later logins
  need no SMS. The phone number stays the account. Another login (such as email) plugs in with
  `loginWithIdentity()` in `src/server/identities.ts`. Off while login codes are shown on screen.
- **Email login:** a code by email (`email-otp.ts`), linked to the phone number the same way. Needs
  the Brevo key too. The email in the profile is typed by the customer and never opens an account.
- **Passwords** (`src/server/passwords.ts`): offered right after a login with a code, then phone (or
  proven email) + password logs in without SMS. A forgotten one is replaced after a new code, which
  ends all other logins. Five wrong tries lock it for 15 minutes. Off while codes are on screen.
- **Session:** signed `kart_session` cookie (httpOnly, 30 days). A mobile app can
  send the `token` from verify-otp as `Authorization: Bearer <token>` instead.
- **Data:** Supabase (Postgres) when `DATABASE_URL` is set. The app creates its
  tables (`kart_users`, `kart_orders`, `kart_stock`, `kart_wallet_txns`) and the
  dummy data (2 customers, 3 past orders, stock for every product) by itself on
  first connect. Without `DATABASE_URL` it falls back to a JSON file
  (`.data/kart-db.json` locally, `/tmp` on Vercel, which resets).
- **Server checks every order:** prices, delivery/platform/late-night/zone fees,
  coupon, tip, store hours (6 AM to 1 AM IST), cash-on-delivery limit and stock.
- **Platform fee:** ₹4 on every order (`PLATFORM_FEE` in `src/lib/pricing.ts`), no
  commission. The customer pays it as a line in `fees` (key `platform`); set
  `PLATFORM_FEE_PAID_BY` to `"shop"` to collect it from local shops instead. Each order
  keeps it in `platformFee`, and `/admin/report` adds it up per shop. It replaced the ₹4
  handling charge; older orders still show theirs.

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
2. Render asks for these values, then deploys. `KART_SECRET` is generated for you.
   - `DATABASE_URL`: the Supabase string (step 2 above, with your password in it)
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the store admin login you want
   - Packer, rider and store owner logins are not settings: after the deploy, log in to the
     admin page and add them under **Packers**, **Riders** and **Stores** (the main store too).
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
npm run test:app-api       # 24 checks of the parts made for the iOS and Android apps
npm run test:owner         # 58 checks of the store owner app API
npm run test:partners      # 67 checks: registration, private papers, approval, photos
npm run test:problems      # error list and the site watch
npm run test:openapi       # is every route described in /api/openapi.json?
npm run test:admin         # 40 store-side checks (admin, packers, statuses, catalogue, settings)
```

To run against Postgres locally, start the app with `DATABASE_URL=postgres://...`.

Demo customers: `9876543210` (Ravi, has orders and ₹150 wallet) and `9123456789`.
Any other valid number signs up a new customer. The OTP is shown on screen until the SMS keys are added.

## For the iOS and Android apps

The customer app is in `customer-app/` (Android and iPhone; its browser version is at `/app`).

The full API is described at **`/api/openapi.json`** (OpenAPI 3.0). Open it in Swagger or
Postman, or generate Swift and Kotlin code from it. It is written in `src/server/openapi.ts`.

What an app does, in order:

1. **On open:** `GET /api/app/config?platform=android&version=1.0.0`. Show the update screen if
   `update.required`, the maintenance screen if `maintenance.on`, and take fees, hours,
   payment methods and delivery areas from here instead of fixing them in the app.
2. **Login:** `send-otp`, then `verify-otp`. Keep `token` in secure storage and send it as
   `Authorization: Bearer <token>`.
3. **Push:** after login, and whenever Firebase gives a new token, `POST /api/me/devices`
   `{token, platform, lang, offers, appVersion}`. `lang` is `en` or `te`. Send `offers: true` only
   if the customer said yes to offers. Android needs notification channels `orders` and `offers`; the Partner app also has `new_orders`, which rings for 5 seconds.
4. **Inbox:** `GET /api/me/notifications?lang=te`, and `POST /api/me/notifications/read` `{ids}` or `{all: true}`.
5. **Logout:** `DELETE /api/me/devices?token=...`, then forget the saved token.
6. **Delete account:** `DELETE /api/me?confirm=true`. It is refused while an order is on the way or
   khata money is due. If the wallet has money, the app must ask first and then add
   `&forfeitWallet=true`. Personal data is erased; the store's sales records stay without the
   customer's name, phone or address.
   The same thing without the app is the public page `/delete-account`; give Google Play that link.

The store admin sends an offer to everyone with `POST /api/admin/notifications` `{title, body, titleTe?, bodyTe?}`.

**Turn on real push messages:** create a Firebase project, add the iOS and Android apps to it
(for iPhone, also upload the Apple push key there), then fill in `FIREBASE_PROJECT_ID`,
`FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`. While they are blank, pushes are only
written to the server log; the inbox works either way. `/api/health` shows `push`: `on`, `off` (values
blank) or `wrong keys` (Google refuses them). Each app also needs Firebase's `google-services.json` in its own
folder (`customer-app/`, `partner-app/`) when it is built. Test: `scripts/push-test.mjs`.

**Update prompt and maintenance:** the `APP_*` variables. All can stay blank.

## Store owner app

For running the shop from a phone. The owner logs in with a phone number and password
(`POST /api/owner/login`), stays logged in for 30 days, and uses only `/api/owner/*`. Admin,
packer and customer logins don't work there, and the owner's login doesn't work anywhere else.
Demo login: `9000000001` / `owner1234`.

| | Owner app | Admin only |
|---|---|---|
| Orders | see, move forward, cancel with a reason, call the customer | |
| Products | add, change price, stock and details | remove, move to another category, add categories |
| Store | open or close, hours, pause an area, surge fee on or off, phone numbers | fee amounts |
| Money | khata, refund requests, sales reports | |
| Customers | list with totals, regulars and quiet ones, notes, order history | offers to everyone |
| Riders | see who is online, their pay and cash, give them orders, take in cash | add, block, change PIN |

To change this split, edit `src/server/owner-powers.ts`.

Main calls: `GET /api/owner/home` for the first screen, `GET /api/owner/orders?status=open`,
`POST /api/owner/stock` (`qty` after a count, `add` when goods arrive), `GET /api/owner/refunds`
and `GET /api/owner/sales?days=7`. For customers: `GET /api/owner/customers?group=regular`,
`GET /api/owner/customers/:id` and `PATCH` the same address with `{note}` for the store's private note. `POST /api/owner/devices` turns on a push for every new
order; it needs the `FIREBASE_*` values, like customer pushes. All of them are described in
`/api/openapi.json` under "Store owner".

### Voice commands

The mic button in the Partner app runs the store by voice: "Add 1 litre milk for ₹60", "Update tomato price to ₹40 per kg",
"Mark eggs as out of stock", "Accept the latest order", "Show today's sales". English, plus simple Telugu commands. Free:
the phone turns speech into text, and our own rules read the text. No AI service is called.

1. `POST /api/owner/voice {texts}` reads the words (`src/lib/owner-voice.ts`), finds the item or order in the owner's own
   store and answers, or gives the change to confirm. It never changes anything.
2. The owner corrects it if needed and confirms. `POST /api/owner/voice/run {action, heard, requestId}` does it through the same
   functions and limits as the buttons (`src/server/owner-voice.ts`), once per `requestId`, and keeps the store's last 200
   changes in the `voice_log:<store id>` document, shown under "Changed by voice".

An item already on the list becomes a price change instead of a second item. Veg or non-veg and prescription are asked, not
guessed. Deleting items is not possible by voice. To swap the rules for a paid AI service later, replace only
`readCommand()`: the confirmation and the limits stay. Tests: `npm run test:voice`.

### More stores (admin creates them)

The admin page **Stores** (`/admin/stores`, API `/api/admin/stores`) creates a store, ticks the
delivery areas it serves and gives its owner a login (mobile number + password). Leave the
password blank to get a made-up one; it is shown once, and the owner must pick their own at
first login (`mustChangePassword: true` in the login answer, then `POST /api/owner/password`).
Until then every other owner route answers 403 `password_change_needed`. Notes about customers are per store,
and a store other than the main one doesn't see khata, email or addresses it doesn't deliver to.
**Reset password** gives a new one and signs every phone out; **Turn off store** blocks the login
and hands its areas back to the main store.

- Orders go to the store whose areas include the customer's area. Areas no store has ticked stay
  with the **main store** (id `main`). Its owner login is set up on the same page (**Set up owner
  login** on the main store's card, `POST /api/admin/stores/main/owner {name, phone, password?}`),
  with the same first-password and reset rules. Until then a demo site accepts `9000000001` / `owner1234`.
- Each store has its own stock (a new store starts at 0, the owner counts it in), its own orders,
  customers, sales, refund requests, riders, open/closed switch and new-order pushes. The admin
  sees every store; `GET /api/admin/orders?storeId=ST01` filters to one.
- Every store starts from the same products and prices. The owner of another store can set their own
  prices, stop selling a shared product, and add products only they sell; all of it counts only in
  that store's areas (`src/server/branch-catalog.ts`, the `branch_catalog` document). Shared names,
  pictures and descriptions are the admin's and the main owner's. Hours, fees and khata stay the admin's and the main owner's (`/api/owner/khata` answers 403 for other stores).
- Packers belong to one store too: the admin page **Packers** (`/api/admin/packers`) adds a packer
  with a name, a 4 to 6 digit PIN and a store, and can change the PIN, move or block them.
- Riders belong to one store (the store picker on the admin Riders page, or `storeId` on
  `/api/admin/riders`) and are offered only that store's orders.
- Shoppers' product stock follows their area: send `areaId` to `/api/products`, `/api/products/:id`
  and `/api/catalog`. `/api/cart/quote` answers with `store: { id, name, open }`.

### Local shops (restaurants, vegetable shops, medical shops...)

A local shop is a store with a `kind` (`src/lib/shops.ts`). It has its own items, prices, hours, address and licence,
and may deliver to areas that other shops and branches also serve. Customers find it through `GET /api/shops?areaId=`
and `GET /api/shops/:id`. Tests: `npm run test:shops`.

- An item's id says whose it is: shop `ST03` has items 3000001, 3000002... Ids below 1000000 are our own products.
  Items live in the `shop_items:<store id>` document, their stock with the other stores' stock.
- The delivery charge (₹25) is on every local shop order; free delivery above ₹199 is for our own products only
  (`computeTotals` in `src/lib/pricing.ts`).
- One order holds one shop's items (`one_shop` otherwise). No coupons or khata on shop orders.
- A shop stays hidden until nothing in `problems` is left: areas, address, phone, at least one item, and a food or
  drug licence number that the admin has checked (`checked: true`). A changed licence has to be checked again.
- Medical shops: prescription items (`rx`) are never shown or sold. Other items the owner adds are `pending` until the
  admin approves them (`PATCH /api/admin/stores/:id/items/:itemId { approved: true }`).
- **Sizes and add-ons** (every shop type but medical): an item can have `sizes` (`Half` 120, `Full` 220: pick one, full
  price each) and `addons` (`Raita` 20: pick any, on top). The pick is part of the product number in carts and orders:
  `id + 1000000000 x (size id + 100 x add-on bits)` (`lineId`, `choiceOf`, `pickedItem` in `src/lib/shops.ts`). So each
  choice is its own cart line, packing line and refund, and `unit` reads "Full + Raita" everywhere. Stock is kept for the
  item (`baseId`). A plain item number means the cheapest size, for apps from before sizes.
- **Food facts on dishes**: `nutrition` (calories, protein; per serving) and `food` (Jain, peanuts), the fields of
  `src/lib/nutrition.ts`, typed by the restaurant. With sizes each size has its own `nutrition`; the item's is the usual
  size's. Nothing is worked out or guessed: a missing fact shows nothing. `pickedItem` drops facts that extras may change.
- **Make it healthy** (`src/lib/healthy.ts`): add-ons named exactly `Less oil`, `Less salt`, `No sugar` and `Extra protein`.
  They are ordinary add-ons, only shown apart. The restaurant switches them on for each dish.
- **Cook it or order it** (`src/lib/dish-recipes.ts`): a restaurant's dish and a recipe kit are matched by name, only when
  sure. `GET /api/shops/:id` gives `recipe` on such a dish; `GET /api/recipes/:slug/dishes?areaId=` gives the dishes for a
  recipe. Add other names of a dish to `ALSO`. Tests for all three: `npm run test:healthy`.
- The admin adds shops at `/admin/shops`; customers find them at `/shops` and on the home page.
- Riders of the branch serving the area collect from the shop; a shop can also have its own riders.
- Test: `npm run test:stores` (64 checks; restart the server before running it twice within 15
  minutes, because its wrong-password checks trigger the login lock).

### Paying the shops

`/admin/money` shows what every shop and rider is owed, and how a month's bills split between shops, riders and Pakkinti
Basket. Code: `src/server/shop-money.ts`; tests: `npm run test:money`. Like rider pay, it only records payments.

- The shop earns its items, less anything missing at packing and refunds approved later. The platform fee and delivery
  charges stay with Pakkinti Basket, which pays the rider. When the customer collects the order, or the owner marks it
  delivered and no rider had it, the shop gets everything but the platform fee.
- `due = earned - held - paid`. `held` is cash the shop took itself, so a shop with only collected orders owes the fees.
- Everything but the payments and the UPI or bank details (`shop_money:<store id>`) is worked out from the orders.
- Shops see it in the Partner app (More, Money) through `GET /api/owner/money`.
- Local shops' orders still can't be paid online: that needs Cashfree Easy Split, so that Cashfree pays the shop itself.

### Many products at once

`POST /api/owner/products/bulk` (and the admin's `/api/admin/stores/:id/items/bulk`) takes an
Excel or CSV file, cells pasted from a sheet, a typed list, or `items`. `dryRun: true` answers the same rows without
saving, for a preview. `GET .../export` gives the list as a sheet to edit and send back. Code: `src/server/bulk.ts`,
file reading in `src/server/table.ts`. Tests for this, sizes and branch prices: `npm run test:menu`.

## Endpoints

| Method | Path | Login | What it does |
|---|---|---|---|
| GET | `/api/health` | | API status |
| POST | `/api/auth/send-otp` | | `{phone}` → `{otpToken, expiresIn, resendIn, demoOtp}` |
| POST | `/api/auth/verify-otp` | | `{phone, otp, otpToken, joinToken?}` → `{user, isNew, linked, token}` + cookie |
| GET | `/api/auth/options` | | `{google, email, password}`: which other logins are on |
| POST | `/api/auth/methods` | | `{login}` → `{password}`: does this phone or email have a password |
| POST | `/api/auth/password` | | `{login, password}` → `{user, token}` + cookie |
| POST | `/api/me/password` | ✓ | `{password, passwordToken}` → `{token}`; the ticket comes with a login by code |
| POST | `/api/auth/email/send` | | `{email}` → `{emailToken, expiresIn, resendIn}` |
| POST | `/api/auth/email/verify` | | `{email, otp, emailToken}` → as `/api/auth/google` |
| GET | `/api/auth/google/start` | | `?to=web\|webapp\|app&challenge=` → Google's page |
| POST | `/api/auth/google` | | `{code, state, verifier}` → `{user, token}` + cookie, or `{needPhone: true, joinToken}` |
| GET | `/api/auth/me` | | `{user}` or `{user: null}` |
| POST | `/api/auth/logout` | | ends the session |
| GET / PATCH | `/api/me` | ✓ | profile (`name`, `email`) and addresses |
| GET | `/api/promotions` | | the featured row of the home page and the referral offer (`null` while off) |
| GET | `/api/boxes` | | ready boxes (kids, gym, diet, ration) and Kids corner's picture lists; also in `/api/app/config` as `boxes` |
| GET / POST | `/api/me/referral` | ✓ | my invite code and friends / `{code}` uses a friend's code |
| GET / POST | `/api/me/complaints` | ✓ | my complaints / `{topic, text, orderId?, photos?}` writes one |
| GET / POST | `/api/me/complaints/:id` | ✓ | one complaint (marks the answer read) / `{text, photos?}` adds a message, `{close: true}` closes it |
| GET | `/api/me/photos/:id` | ✓ | a photo I sent |
| GET / POST | `/api/me/addresses` | ✓ | list / add address |
| PATCH / DELETE | `/api/me/addresses/:id` | ✓ | edit / remove address |
| GET | `/api/me/wallet` | ✓ | Pakkinti wallet balance and history (the family's wallet when in a family) |
| POST | `/api/me/wallet/topup` | ✓ | `{amount, method?}` add money (demo) |
| GET / POST | `/api/me/khata` | ✓ | credit book: status, limit, dues, purchases, payments / ask for one |
| POST | `/api/me/khata/pay` | ✓ | `{amount}` pay by UPI (demo). Cash is recorded by the store |
| GET / PUT | `/api/me/regular-list` | ✓ | monthly list / save it: `{items?: {"12": 2}, addedToCart?: true}` |
| GET | `/api/repeats/options?areaId=` | | what can come every day: products, restaurants' tiffins, times, first possible day |
| GET / POST | `/api/me/repeats` | ✓ | my daily deliveries and tiffins / `{items, window, weekdays?, from?, until?, addressId or address, note?, expectedTotal?}` starts one |
| POST | `/api/me/repeats/quote` | ✓ | what one day costs, same body |
| PATCH / DELETE | `/api/me/repeats/:id` | ✓ | change it, `{pause: {from?, until?}}`, `{pause: null}` / stop it |
| PUT | `/api/me/repeats/:id/days/:date` | ✓ | `{skip: true or false}` |
| GET / PUT | `/api/owner/coming`, `/api/owner/coming/:date` | owner | the coming week / `{off}` no deliveries on that day |
| GET / PUT | `/api/admin/coming?storeId=`, `/api/admin/coming/:date` | admin | the same for any store, `{off, storeId?}` |
| GET | `/api/rider/coming` | rider | how many come, by time and village |
| GET | `/api/cron/repeats` | | makes the orders that are due (Vercel's timer calls it) |
| GET / POST / PATCH | `/api/family` | ✓ | your family / create `{name, myName?, members?}` / owner edits `{name?, homeAddress?, newCode?}` |
| POST | `/api/family/join` | ✓ | `{code}`; the owner must have added your phone number first |
| POST | `/api/family/leave` | ✓ | leave; when the owner leaves, the family is deleted |
| POST, PATCH / DELETE | `/api/family/members`, `/api/family/members/:id` | owner | add, edit (`limit` = ₹ a month) or remove a member |
| GET | `/api/family/orders` | ✓ | owner: everyone's orders; members: their own |
| GET | `/api/categories` | | categories with product counts |
| GET | `/api/products` | | `q, category, subcategory, brand, tag, sort, inStock, page, limit` |
| GET | `/api/products/:idOrSlug` | | one product with stock and pack sizes |
| GET | `/api/serviceability` | | `?pincode=521165` or `?lat=&lng=` |
| GET | `/api/coupons` | | the coupons that work now (the admin makes them); logged in: `used: true` on the ones this customer has used |
| GET | `/api/products/:id/reviews`, `/api/shops/:id/reviews` | | average, stars and comments; first names only |
| GET | `/api/recipes/:slug/dishes` | | the recipe's dish ready-made, from restaurants delivering to `areaId` |
| GET | `/api/mandi` | | wholesale vegetable rates the store typed, today and yesterday |
| GET | `/api/store` | | `?areaId=` open now?, hours, fees right now, zone paused?, phone numbers |
| GET | `/api/catalog` | | the admin's catalogue changes and stock (the web shop applies these) |
| POST | `/api/cart/quote` | | `{items, coupon?, tip?, areaId?}` → the exact bill; logged in, a coupon used before answers 409 `coupon_used` (each coupon once per customer, a cancelled order gives it back) |
| GET / POST | `/api/orders` | ✓ | your orders / place an order |
| GET | `/api/orders/:id` | ✓ | one order with live status |
| POST | `/api/orders/:id/cancel` | ✓ | cancel before packing; paid orders refund to wallet |
| POST | `/api/orders/:id/replacements/:productId` | ✓ | `{approve}`: answer a replacement the packer offered |
| GET / PUT | `/api/orders/:id/review` | ✓ | rate a delivered order: `{products?: [{productId, stars, text?}], store?: {stars, text?}, rider?: {stars, text?}}` |
| GET / POST | `/api/orders/:id/receipt/email` | ✓ | can it be emailed, and to which address / email it (`{email?}`) |
| GET / POST | `/api/orders/:id/receipt` | ✓ | the receipt as a PDF (`?lang=te`) / a link to it that opens without a login for 10 minutes |
| POST | `/api/orders/:id/issues` | ✓ | `{productId, qty?, kind, note?, photos?}` report a missing, damaged, wrong or expired item within 48 h; every refund waits for the store owner or admin to approve it |
| GET | `/api/admin/khata` | admin | every khata, requests first |
| PATCH | `/api/admin/khata/:userId` | admin | `{action?: "approve"\|"pause"\|"resume"\|"close", limit?}` |
| POST | `/api/admin/khata/:userId/payments` | admin | `{amount}` cash received at the store |
| GET / POST | `/api/whatsapp/webhook` | | called by Meta: verification and customers' messages |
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
`kart_wallet` takes the money from the Pakkinti wallet). A family owner can add
`"orderedBy": {"id": "<member id>"}`; members always order as themselves. An order over a limit gets
`409` with code `wallet_low`, `khata_not_active`, `khata_limit` or `family_limit`. If `expectedTotal` doesn't match the
server's bill you get `409 price_changed` with the new quote.

### Store pickup

The quote answers `pickup: {name, address, phone, lat?, lng?}` when the customer can collect the order themselves, else
`null` (`src/server/pickup.ts`). Send `pickup: true` with the quote and the order: no address, no tip, no delivery,
distance, busy-hour or late-night charge; the platform fee stays. `areaId` picks the store. Cash orders say "Pay at the
store" and count as paid when handed over. Riders never see these orders. When the store marks it `packed` the customer's
step is `ready` and they get their code (`deliveryCode`); the store then posts `{status: "delivered", code?}` (packers may
too; `out` means the same here). The admin switches pickup on or off and sets the main store's address (blank on a live site, and then not offered) under Hours, zones &
fees; branches and local shops use their own address. Test: `npm run test:pickup`.

### Office group lunch

One person starts a lunch at a restaurant and shares the link, everyone picks their own dish, and the starter places it as one order. Code: `src/server/lunch.ts`, shared rules in `src/lib/lunch.ts`, tests in `npm run test:lunch`.

- Picks wait in the document `lunch:CODE` (`lunch-recent` lists the latest). Nothing is ordered or taken off the shelf before the starter orders, and nothing is ordered by itself when the time is over.
- The order is a normal cash order of the starter with `order.lunch.people`: each name, their dishes and `pay` (their dishes plus an equal part of delivery and fees; all parts add up to the total). The restaurant, packer and admin see it to write a name on each box. Everyone else gets a message with their part.
- Restaurants only, 15 minutes to 2 hours, up to 20 people, 6 items each, and ₹3,000 in all (the cash limit).
- The starter sees all picks. Others see only their own, how many have picked, and the starter's first name.
- An order can't be placed twice: the lunch is held while it is placed, and an order that already carries its code is found again.
- On the website and in the app the normal cart is used: while a lunch is active, the cart from that restaurant is sent to the lunch instead of the checkout.

### Order with neighbours

People on the same street share one trip, so the ₹25 delivery charge is split. Code: `src/server/together.ts`, shared rules in `src/lib/together.ts`, tests in `npm run test:together`.

1. `POST /api/together` `{areaId, minutes}` starts one (30, 60 or 120 minutes). The answer has a `code` and the `link` to send on WhatsApp.
2. `GET /api/together/CODE` shows how many homes are in it. Names, addresses and items of the others are never shown.
3. Each home places its own order with `together: CODE` and pays the normal delivery charge. The store does not pack it yet.
4. It closes when the time is over, when 5 homes are in, or when the starter calls `POST /api/together/CODE/close`. Then every home pays `ceil(25 / homes)`. What was paid online goes back to the bank, wallet money to the wallet, and a cash or khata bill gets lower. Nobody ever pays more later.

- Same area as the starter, one order per home, items for ₹50 or more, our own products only, delivery now (no slot, no pickup).
- Orders of ₹199 or more have free delivery as always, and still count as a home. The platform fee and the far, late and busy charges stay on every order.
- While it is open a customer can cancel. After it closes with 2 homes or more only the store can, and the others keep their lower charge.
- One rider takes all homes and gets the pay of one trip, shared over the orders.
- Closing on time is done by whoever asks for orders next (customer, store, rider) and by `/api/health`, so it can be a few minutes late when nobody is looking.

### Complaints

Customers write from Account, Help or an order, with up to 3 photos a message; the admin answers on
`/admin/complaints` (`src/server/complaints.ts`, topics in `src/lib/complaints.ts`). `open` waits for the store,
`answered` for the customer, `closed` is finished; writing on a closed one opens it again for 30 days. Limits: 5 open
complaints, 30 messages a day and 40 photos per customer. Photos are base64 in the JSON body, shrunk on the phone,
and private: only that customer and the admin can open them (a refund photo also the order's store, at
`/api/owner/orders/:id/photos/:photoId`). Deleting the account deletes complaints and photos.
Test: `npm run test:complaints`.

## Registration of stores, restaurants and riders

People register in the Partner app; the admin answers on `/admin/partners`. Logic in `src/server/partners.ts`.
Test: `npm run test:partners`.

1. `POST /api/auth/send-otp`, then `POST /api/partner/register` with the code, `role` (`store` or `rider`) and a password
   they choose (riders: a 6-digit PIN). `POST /api/partner/login` opens it again.
2. `PATCH /api/partner/me` saves the form, `PUT /api/partner/papers/:kind` a photo (base64), `POST /api/partner/submit` sends it.
3. The admin approves, asks for a correction, or rejects (`POST /api/admin/partners/:id/decision`). Approving makes a local
   shop or a rider, and the chosen password or PIN becomes the login. Riders can log in with their phone number or rider ID.

**Private papers:** identity proof, licences and bank details are kept in the database (`kart_files`, `kart_applications`),
never behind a public link. Only the person's own login and the admin login get them. While login codes are shown on screen
(demo codes), a code alone does not open an existing registration, and the admin is told to call the number first.
On a live site registration stays closed until `ADMIN_PASSWORD` is set, because the demo admin login is public.
A form that was not sent is deleted after 14 days.

**Deleting an account:** a rider or owner asks in the app (`POST /api/rider/closing` or `/api/owner/closing`). The admin sees
it on `/admin/partners`, settles the money and presses Delete account (`DELETE /api/admin/partners/closings/:id`). That
erases the login, name, phone, papers and bank details (`src/server/partner-closing.ts`); order and payment records stay.
New kinds of rider or owner data must be erased there too.

**Photos:** `src/server/photos.ts`. Up to 2 MB each and 350 MB together, so orders still fit in Supabase's free 500 MB.
Public ones (shop logo, shop, items) are at `/photos/:id`; upload with `POST /api/owner/photos` or
`POST /api/admin/stores/:id/photos`, then send the id as `photo` or `logo`.

## Store side (admin and packers)

Logins: `POST /api/admin/login {email, password}` (store admin; `ADMIN_EMAIL` / `ADMIN_PASSWORD`,
demo `admin@pakkintibasket.in` / `basket1234`) and `POST /api/staff/login {staffId, pin}` (packers the admin
added on the Packers page; on a demo site also PK01 to PK03 with PIN `1234`). A packer sees and changes only their own store's orders and stock. Both return a `token` (send it as `Authorization: Bearer`) and
set the `kart_staff` cookie for the web panel. Sessions last 12 hours.

| Method | Path | Who | What it does |
|---|---|---|---|
| GET | `/api/admin/me` | | who is signed in, or `{staff: null}` |
| POST | `/api/admin/logout` | | ends the store session |
| GET | `/api/admin/dashboard` | admin | today's orders, sales and statuses, open orders, low stock, customer count |
| GET | `/api/admin/orders` | staff | `?status=open\|new\|accepted\|picking\|packed\|out\|delivered\|cancelled&since=&limit=&offset=` |
| GET | `/api/admin/orders/:id` | staff | one order with customer id and status history |
| POST | `/api/admin/orders/:id/status` | staff | `{status}`: forward only; packers can't mark `delivered` (also `/api/staff/orders/:id/status`) |
| POST | `/api/admin/orders/:id/issues/:issueId` | admin | `{action: "approve"\|"decline", amount?}` answers a refund request |
| GET | `/api/admin/complaints` | admin | `?status=open\|answered\|closed&userId=&limit=` complaints with how many wait for an answer |
| GET / POST | `/api/admin/complaints/:id` | admin | one complaint / `{text?, close?}` answers it, closes it, or both; the customer gets a notification |
| GET | `/api/admin/photos/:id` | admin | a photo a customer sent with a complaint or refund request |
| POST | `/api/admin/orders/:id/cancel` | admin | `{reason?}` until it's out for delivery; paid orders refund to the wallet, stock goes back |
| GET / POST | `/api/admin/products` | staff / admin | list with stock (`?q=&category=&lowStock=1`) / add a product |
| PATCH / DELETE | `/api/admin/products/:id` | admin | edit any field (price can't go over MRP) / remove from the shop |
| PUT | `/api/admin/products/:id/stock` | staff | `{qty}` after a shelf count |
| POST | `/api/admin/categories` | admin | `{name, icon?, subcategories?}` |
| POST | `/api/admin/categories/:slug/subcategories` | admin | `{name}` |
| PATCH | `/api/admin/mandi` | admin | `{rates: {onion: 24, potato: null}}` today's wholesale rates per kg; null clears one |
| GET / PATCH | `/api/admin/settings` | admin | hours, late-night and surge fees, zones (fee, paused), store phone numbers |
| GET / PUT | `/api/admin/catalog` | admin | all catalogue changes at once (the web admin panel uses this) |
| PUT | `/api/staff/orders/:id/packing` | staff | picked, missing and replacement items; replacements wait for the customer |
| GET / POST | `/api/admin/counter-bills` | admin | walk-in counter bills (catalogue prices, stock comes off) |
| GET | `/api/admin/reports/sales` | admin | `?date=YYYY-MM-DD`: online orders and counter bills, by payment, items sold |
| GET | `/api/admin/reports/range` | admin | `?from=&to=` (up to 366 days): totals of customers, shops and riders, sales by day, store, town, payment, rider and product |
| GET | `/api/admin/changes` | admin | `?kind=&q=&after=&limit=`: who changed which price or setting, newest first |
| GET / POST | `/api/admin/areas` | admin | towns we deliver to / add one |
| PATCH / DELETE | `/api/admin/areas/:id` | admin | change or remove a town that was added |
| GET / PATCH | `/api/admin/promotions` | admin | featured products, the referral offer and how it is doing |
| GET / PATCH | `/api/admin/boxes` | admin | ready boxes: `{kind, boxes}` replaces the boxes of one kind; `{kidsLists}` sets the pictures of Kids corner |
| POST | `/api/admin/messages/preview` | admin | checks a message to all customers and counts them; sends nothing |
| GET / POST | `/api/admin/messages` | admin | sent messages / send one: `{title, body, titleTe?, bodyTe?, customers, key}` |
| GET | `/api/admin/customers` | admin | `?q=<phone, name or note>&group=all\|new\|regular\|quiet\|khata&sort=recent\|spent\|orders` |
| GET / PATCH | `/api/admin/customers/:id` | admin | profile, addresses, orders and ratings / `{note?, blocked?, reason?}` |
| GET / POST | `/api/admin/coupons` | admin | coupons with their use / make one |
| PATCH / DELETE | `/api/admin/coupons/:code` | admin | change, switch on or off / delete |
| GET | `/api/admin/reviews` | admin | `?kind=product\|store\|rider&maxStars=3`; a shop owner has `/api/owner/reviews` for its own orders |
| PATCH | `/api/admin/reviews/:id` | admin | `{hidden}` hides the comment from customers; its stars still count |

**Order statuses** go `new → accepted → picking → packed → out → delivered` (or `cancelled`).
The customer's tracking follows them: `placed` (new, accepted), `packed` (picking, packed),
`out`, `delivered`. Nothing moves on a timer; an order is only delivered when the store
marks it. Customers can cancel until picking starts. Every change creates a notification.
When an order is marked packed, missing items, declined or unanswered replacements and
cheaper replacements are refunded once (`order.packRefund`): to the Pakkinti wallet for paid
orders, off the khata for khata orders; cash orders simply pay less.

The web admin panel (`/admin`) and the packer screen (`/packer`) sign in through these
routes, load every customer's orders every 15 seconds and send their changes here.
Catalogue changes, stock counts and store settings are saved on the server and every
shop loads them.

## Ratings, receipts, coupons and blocked customers

- **Ratings** can only be given for a delivered order, for what really arrived. A customer has one
  rating per product and per shop (a new one replaces it); riders are rated once per delivery. The
  averages take the place of `rating` and `ratingCount` everywhere; without ratings both are 0 and
  nothing is shown. In `/api/orders` a delivered order has `review: "open"` or `"done"`.
- **Receipts** are made from the order when asked for (`src/server/receipt.ts`, English or Telugu).
  They show the licence of the local shop that sold the order, and no tax number: Pakkinti Basket has no GST.
  They are emailed (`src/server/receipt-email.ts`) when an order is delivered, if the customer has an email in the
  profile, and from "Email receipt" on the order's page. A failed email never touches the order; the reason goes to
  `/admin/health`. The profile's email is typed by the customer and not proven: never find an account by it.
  Test: `npm run test:email`.
- **Coupons** are kept in the `coupons` document. A live site starts without any. A coupon works once
  per customer, never on local shops' orders, and can have dates, a limit on uses and "first order only".
- **Blocked customers** get 403 `account_blocked` when they order, also on WhatsApp.
- Check it all with `npm run test:reviews`.

## Change log, towns, promotions, referrals and messages

- **Change log**: call `logChange()` (`src/server/changes.ts`) after saving any price or setting. Who did it
  comes from the login of the request.
- **Towns** the admin adds are kept in the `areas` document next to the first ones in
  `src/lib/data/serviceability.ts`. The shop gets them from `/api/store` as `addedAreas`.
- **Referrals** are off until the admin sets a reward. The friend enters the code before their first order.
  Both rewards go to the wallets once, when the friend's first big enough order is delivered. The amounts
  are the ones promised when the friend joined. A customer can bring up to 25 friends.
- **Messages to all customers** go to the notifications page, and as a push to phones that agreed to
  offers. Sending needs the number of customers from the preview, and a `key` that makes it go out once.
- Check it all with `npm run test:ops`.

## Ordering on WhatsApp

A customer messages the store's WhatsApp number with a list ("2 kg onion, palu 2", in
English, Telugu script or Telugu in English letters). The reply is the bill. The first time
it also asks for the address (typed, or a shared location). The customer taps cash or UPI
on delivery and a real order is placed, on the same account as the app (matched by phone
number) and marked `"via": "whatsapp"`. They can also send `same as last time`,
`remove milk`, `milk = 3`, `change address`, `status`, `cancel order`, `telugu` or `english`.

The code is in `src/server/whatsapp/`. It stays off until the settings below are filled in.

To connect it:

1. On [developers.facebook.com](https://developers.facebook.com) create a Business app and
   add **WhatsApp**. Meta gives a free test number; later add the store's own number (it
   can't be in use in the normal WhatsApp app at the same time, unless you link the two).
2. On your host (Render or Vercel, under Environment) add:
   - `WHATSAPP_TOKEN`: a permanent token. Meta Business settings > System users > Generate
     token, with the `whatsapp_business_messaging` permission.
   - `WHATSAPP_PHONE_NUMBER_ID`: on the app's WhatsApp > API setup page. It is not the phone number.
   - `WHATSAPP_APP_SECRET`: App settings > Basic > App secret.
   - `WHATSAPP_VERIFY_TOKEN`: any text you make up.
3. Redeploy, then in the Meta app open WhatsApp > Configuration > Webhook. Callback URL:
   `https://YOUR-SITE/api/whatsapp/webhook`, verify token: the text from step 2. Save, then
   subscribe to the **messages** field.
4. Send "Hi" to the number. Then set the same number as the store's WhatsApp number in the
   store settings, so the site's WhatsApp button opens this chat.

`DATABASE_URL` should be set too: without it chats and orders are lost on restart.
WhatsApp charges businesses in India for replies after a free monthly amount, so check
Meta's current rates and add a payment method there.

Test without Meta: the top of `scripts/whatsapp-test.mjs` shows how (`npm run test:whatsapp`).

## Delivery rider API

The phone app for riders and stores is in `partner-app/` (its browser version is at `/partner`).

For the delivery boy app. The store admin adds riders; each gets an ID (`RD04`) and a PIN.
Login gives a `kart_rider` cookie and a `token` for `Authorization: Bearer <token>` (7 days).
Demo riders `RD01` to `RD03` (PIN `1234`) work only while `ADMIN_PASSWORD` is not set.

| Method | Path | What it does |
|---|---|---|
| POST | `/api/rider/login` | `{riderId, pin}` → `{token, rider}`; locks for 15 min after 5 wrong PINs |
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
| GET | `/api/rider/earnings`, `/api/rider/history` | today, last 7 days, months, incentives and pay owed / delivered orders |
| GET | `/api/rider/earnings/2026-12` | one month day by day |
| GET | `/api/rider/payments` | pay received from the store |
| GET / POST | `/api/admin/riders` | admin: list / add `{name, phone, vehicle?, pin}` |
| PATCH | `/api/admin/riders/:id` | admin: `{name, phone, vehicle, pin, active}` |
| POST | `/api/admin/riders/:id/deposits` | admin: `{amount}` cash handed in |
| GET | `/api/admin/riders/:id/pay?month=2026-12` | admin: months, payments and what is owed |
| POST | `/api/admin/riders/:id/payments` | admin: `{amount, method: cash, upi or bank, note?}` records pay given; no money moves |
| DELETE | `/api/admin/riders/:id/payments/:paymentId` | admin: cancel a payment recorded by mistake |
| GET / POST | `/api/admin/rider-incentives` | admin: trip targets / add `{per: day, week or month, trips, amount}` |
| DELETE | `/api/admin/rider-incentives/:id` | admin: end a target |
| PUT | `/api/admin/orders/:id/rider` | admin: `{riderId}`, or `null` to put it back on offer |
| GET | `/api/orders/:id/rider` | customer: the rider, live location (only while the bag is on its way), `pickup`, `drop`, `etaMinutes` (a rough estimate) |
| GET | `/api/admin/deliveries` | admin: orders riders have now, with live positions, for `/admin/map` |

Riders see an order once the store accepts it, and the customer's name, phone and address only
between accepting and delivering. The customer gets a 4-digit `deliveryCode` in the order and in
the "Out for delivery" message. Trip pay is ₹25 for up to 5 km,
plus ₹6 for each km beyond 5, plus the tip (`tripPay` in `src/server/rider-orders.ts`).

Incentives and payments are in `src/server/rider-pay.ts`. There are no incentives until the admin
adds one on the Riders page. A target counts trips in one day, week (from Monday) or month, India
time, including the one it was added in. Only the highest target reached in a period pays. Ending a
target keeps what riders already earned, except within 10 minutes of adding it (a typing mistake).
Pay owed is everything earned since the first trip minus the payments recorded, so pay given
before this existed has to be recorded once.
Test with `npm run test:rider`.

### Live map

Maps are free: pictures from OpenFreeMap (no account or key, no uptime promise), drawn with MapLibre in
`src/components/map/LiveMap.tsx`. Keep the credit line under the map; the licence asks for it. There is no
road routing, so times are estimates by distance (`src/lib/live-map.ts`) and directions open Google Maps by a link.

A customer can mark the house on the map: `spot: {lat, lng}` on an address or an order. Without it `drop.exact`
is false and `drop` is the middle of the village.

The phone apps show the page `/live-map?lang=en|te` in a web view (or a frame in their browser versions):

- The page posts `{"listening":true}`, then `{"ready":true}` or `{"failed":true}` once it has points to draw.
- After `listening`, and whenever something moves, the app posts JSON
  `{location, pickup, drop, view?}`, the same fields as `/api/orders/:id/rider`. `view: "rider"` is for the rider's own screen.
- To mark a house, the app posts `{view: "pick", center, spot, mark?}`: the middle of the delivery area, the place marked
  so far (or null) and, for "I'm here now", the phone's own place. The page answers `{"pick":{lat,lng}}` or
  `{"tooFar":true}`; the app then posts the new `spot`.
- A frame must be on the same site; other senders are ignored.

## Online payment

The customer pays first, and the order is placed only once the money has come (`src/server/payments.ts`).

1. `POST /api/payments` with `{purpose: "order", order}` (the body of `POST /api/orders`, without `payment`),
   or `{purpose: "wallet" | "khata", amount}`. It checks everything, opens an order at Cashfree and returns `payUrl`.
2. The customer pays on Cashfree's page, which `/pay/<id>` opens, and comes back to `/pay/<id>`. Apps open
   `payUrl` in the phone's browser and ask `GET /api/payments/<id>` until it is `done`, `wallet` or `failed`.
3. The server asks Cashfree itself whether the money came. Messages to `/api/payments/webhook` only make it ask.

Refunds of orders paid online (cancelled, items missing at packing, requests the store approved) go back
through Cashfree to the account the customer paid from (`src/server/bank-refunds.ts`). They are written on the
order as `bankRefunds` in the same step, sent right after, and tried or checked again from the webhook and from
`GET /api/health`, which the site watch opens every few minutes. If Cashfree refuses one, the customer gets it in
the Pakkinti wallet.

If a paid order can't be placed any more (sold out), or the money comes after the 20 minutes, it goes to the
customer's Pakkinti wallet. Local shops' orders can't be paid online yet. Wallet money from before real
payments (pretend top-ups) is left out of the balance (`wallet-real.ts`). Test with `npm run test:payments`.

## Settings (environment variables)

| Name | Default | Meaning |
|---|---|---|
| `KART_SECRET` | demo secret | Signs OTP tickets and logins. **Set a long random value on Vercel** (Render generates it). If it is forgotten on a site with a database or `ADMIN_PASSWORD`, a key is made from those instead. |
| `MESSAGECENTRAL_CUSTOMER_ID`, `MESSAGECENTRAL_PASSWORD` | unset | Real SMS login through Message Central (`src/server/sms.ts`). While unset, the code is shown on screen. |
| `SMS_DAILY_LIMIT` | 500 | Most login codes texted in 24 hours by the whole site |
| `BREVO_API_KEY` | unset | Emails through Brevo (`src/server/email.ts`). While unset, no email is sent. |
| `EMAIL_FROM`, `EMAIL_REPLY_TO` | `noreply@pakkintibasket.in`, the support email | Sender (its domain must be authenticated in Brevo) and where replies go |
| `EMAIL_DAILY_LIMIT` | 300 | Emails in 24 hours: two thirds for receipts, one third for login codes |
| `OTP_MODE` | unset | `demo` shows the code on screen even with the SMS keys set; `sms` never shows it |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | unset | "Continue with Google". Needs the SMS keys too. Redirect URI at Google: `<site>/api/auth/google/callback`. Test with `npm run test:google`. |
| `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY` | unset | Real online payment (see "Online payment"). Cashfree's test keys work on test copies only; on the live site they leave online payment off. Redeploy after changing them. |
| `DATABASE_URL` | unset | Supabase / Postgres connection string (transaction pooler, port 6543). `POSTGRES_URL` also works. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | demo login | Store admin login. **Set both on a live site**, because the demo login is public in this repo. |
| `PAYMENTS_MODE` | unset | `live` turns off the pretend payments on test copies. The live site never has them: without the Cashfree keys it takes cash on delivery, khata and the Pakkinti wallet only. |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | unset | Ordering on WhatsApp (see above) |
| `WHATSAPP_API_VERSION` | `v26.0` | Meta API version |
| `KART_DATA_FILE` | see above | Where the JSON data is saved when there is no database |
| `SAMPLE_DATA` | off on Vercel production and Render, on elsewhere | `on` fills an empty database with two invented customers and shows sample products, prices, stock, coupons, farmers, ratings, market rates and riders. `off` shows only what real people entered: the shop starts empty, and the admin adds products (Products > Ready list copies a common item with the store's own price and stock). Read at build time. With `off`, the invented customers, orders and shelf counts an older database still holds are **deleted** at startup; real ones stay. |
| `KART_RESET_KEY` | unset | Turns on `POST /api/dev/reset`, which **erases all data**. Leave unset on a live site. |
| `NEXT_PUBLIC_SITE_URL` | the Render address on Render, else `https://www.pakkintibasket.in` | Public address for the sitemap and share previews. Read at build time, so redeploy after changing it. |

The optional mobile app and WhatsApp settings (`FIREBASE_*`, `APP_*`, `WHATSAPP_*`) are explained in `.env.example`.

## Login limits

Admin, packer and rider logins lock for 15 minutes after 5 wrong tries from one address, and a
PIN stops accepting new addresses after 100 wrong tries in a day (`src/server/login-guard.ts`; use
`guardLogin` for any new login). Tries are counted in the `kart_tries` table, so the limits hold on all
copies of the server together; `npm run test:limits` checks that with two copies on one database. Changing a password or PIN ends the sessions made with the old one.
`npm run test:security` checks these limits, refunds and the live-site settings.

## Many customers at once

`npm run test:load` plays hundreds of customers who browse, log in, order and follow the order, and then
60 who want the last 10 of one product. Only for a private copy with a test database. On 2026-12-22, with
three server copies, a pooler of 15 connections and 40,000 old orders: 400 customers at once ordered in
0.1 to 0.3 s, 1,000 at once in 2 to 4 s, with no failures.

## Problems and alerts

- Unexpected errors in any API route (`route()` in `src/server/http.ts`), in pages
  (`src/instrumentation.ts`) and in customers' browsers (`src/lib/report-problem.ts`) are counted in
  the `problems` document, with phone numbers and emails taken out. The admin sees them on
  `/admin/health` and marks them as solved.
- `.github/workflows/site-watch.yml` opens the site about every 10 minutes. When the site or database
  doesn't answer, the server noted a new problem, or a backup is 2 days late, it opens a GitHub issue
  assigned to the repo owner, which GitHub emails. The issue closes by itself. The repo is public, so
  issues never hold details. Other address: repository variable `SITE_URL`. GitHub starts scheduled jobs
  late or not at all when it is busy, so the backup script in the shop's Google account also looks every
  10 minutes and emails the owner (`watch()` in `src/lib/drive-backup-script.ts`).
- Test: `npm run test:problems`.

## Backups

Supabase's free plan makes no backups. The admin turns on our own under **Problems & backups**
(`/admin/health`), which gives a script for the shop's Google account (Google Apps Script). Every
night at 3 it saves all `kart_` tables in a private Google Drive folder, reads the file back and has
the site compare its fingerprint. Copies are kept 30 days. Photos are saved apart, only new ones each
night, with a fresh full set every month. New tables named `kart_...` are included by themselves.

**To restore** into a new, empty database (a new Supabase project):

1. Download the newest `pakkinti-basket-....gz`, and all files of the newest complete `Photos ...` folder.
2. `DATABASE_URL="postgres://...new..." node scripts/restore-backup.mjs pakkinti-basket-....gz photos-*.gz`
3. Set `DATABASE_URL` on Vercel to the new database and redeploy.

It checks that the files are whole and changes nothing if they are not. A customer who deleted their
account after that backup comes back with it: delete them again. Backup files hold personal details,
so never put them on GitHub or in a chat. Test: `npm run test:backup` (two local test databases).

## Going live (not done yet)

1. Real SMS: built; needs the `MESSAGECENTRAL_*` keys.
2. Real database: done (Supabase), once `DATABASE_URL` is set on Vercel.
3. Real payments: built; needs the `CASHFREE_*` keys, and the website address approved at Cashfree.
4. Store admin, packers, catalogue, stock and store settings: done (on the server).
   Replacement items, counter billing and the sales report are on the server too.

## Daily deliveries and tiffins

One system for both: `src/lib/repeats.ts` (rules), `src/server/repeats.ts` (plans, screens),
`src/server/repeat-run.ts` (the evening job), `src/server/store/repeats.ts` (table `kart_repeats`).

- A plan is not a payment. After 8 PM the job makes an ordinary order for the next day, cash or UPI
  at the door. Skipped, paused and impossible days never get an order.
- Until 8 PM the evening before, a day can be changed or skipped. After that skipping cancels the
  order, while the store hasn't started on it.
- Something not on the shelf: the job waits for the store until 10 PM, then sends what there is.
  The customer pays only for that. Nothing left: no order, and the customer is told.
- The Close switch of tonight doesn't stop tomorrow's deliveries. A store marks a day as "no
  deliveries" instead (`/api/owner/coming/:date`).
- The plan pauses by itself, with a message, when the rider couldn't hand over the last order, the
  shop or dish is gone, or the account is blocked.
- `vercel.json` starts the job three times a night. The Hobby plan allows that, but only somewhere
  within the hour, and it may miss one, so the site watch (`/api/health`) starts it too. A unique
  index keeps it at one order for each plan and day.
- A dish can be ordered every day once the restaurant ticks lunch or dinner on it (`tiffin`).
- Test: `npm run test:repeats` with `KART_RESET_KEY=test` set for the app.

## Running low? and monthly ration

- **Running low?** learns from the customer's own delivered orders: a need (rice, dal, toothpaste) counts after three purchases on different days at an even pace of 5 to 120 days (`src/lib/running-low.ts`). Cancelled orders, orders for someone else, local shops and running daily deliveries don't count.
- `GET /api/me/running-low` gives what may finish soon, `PATCH` takes `{on}`, `{alerts}`, `{later: key}` ("I still have some"), `{never: key}` and `{again: key}`. Kept in `kart_running_low`, deleted with the account.
- Messages are off until the customer switches them on. They go out with the daily job `/api/cron/repeats`, only from 8 AM to 10 PM, at most one in three days and one per purchase. Toiletries and baby care are never named in a message.
- **Monthly ration** (`src/lib/ration.ts`) fills a basket from products in stock for the number of people and the budget. The amounts per person in `STAPLES` are estimates: change them there. Nothing is ordered or charged by itself. The admin's own ration baskets are made at `/admin/boxes`.
- The phone app uses the same two files (`npm run sync` in `customer-app`).
- Test: `npm run build && npm run test:running-low` (starts its own copy of the site).

## Gym food and food needs

- **Facts from the packet** (`nutrition`, `food` on a product; rules in `src/lib/nutrition.ts`) are typed in by the store in the product editor. Every fact is optional. A missing one is "Not known" everywhere, never safe and never guessed. The product list has a "No packet facts" filter. Low sugar and low salt use FSSAI's limits (5 g sugar in 100 g, 2.5 g in 100 ml, 120 mg sodium).
- **Food needs and family plates** can say something about someone's health, so they stay on the customer's device (`src/lib/store/diet.ts`, app `src/lib/diet.ts`). They are never sent to the server. Logging out and deleting the account erase them.
- **Pages**: `/gym`, `/diet`, `/diet/week` (`makeWeek`), `/diet/plates`. Dishes are the recipe kits; gym packs are the kits of the collection `gym`, next to the admin's ready boxes of kind `gym` and `diet`. Swap ideas are the rules in `src/lib/swaps.ts`. No text may promise a health result.
- **Gym partners** (`src/server/gyms.ts`, `/admin/gyms`): a gym's code gives its members a group price on our own products. It is off until the admin sets the amount. `POST /api/me/gym` joins; the server then takes it off every order without a coupon (`groupPrice: true` on the quote). Local shops' orders and repeating deliveries don't get it. The gym is never told who joined.
- Test: `npm run test:diet`.
