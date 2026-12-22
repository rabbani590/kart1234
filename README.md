# Pakkinti Basket: 10-minute grocery delivery

Green and white customer storefront, built with Next.js 16, React 19, TypeScript and Tailwind CSS 4.
Launch city: Vuyyuru, Andhra Pradesh. Live at https://www.pakkintibasket.in.

The backend API (phone OTP login, products, cart bill, orders, wallet) is in the same app: see [BACKEND.md](BACKEND.md).

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```

## What's built (phase 1)

| Screen | Route |
|---|---|
| Home (banners, categories, product rows) | `/` |
| Category listing (sub-categories, sort) | `/c/[category]` |
| Product detail | `/p/[slug]` |
| Search (trending + results) | `/search?q=` |
| Cart (drawer on desktop, page on mobile) | `/cart` |
| 404 | any unknown URL |

## Project layout

```
src/app/              routes
src/components/       ui/, layout/, catalog/, cart/
src/lib/api.ts        mock API layer: swap for the real backend later
src/lib/data/         sample categories and products
src/lib/store/cart.ts cart state (Zustand, saved in localStorage)
src/app/globals.css   brand colour tokens (bg-kart-green, text-kart-ink, ...)
brand/                the logo (mark.svg) and ready icon files for the phone apps
prototype/            the first plain HTML version
```

## Brand colours

| Token | Hex | Tailwind class |
|---|---|---|
| Pakkinti Basket Green | `#0E9F4F` | `kart-green` |
| Green Dark | `#0A7A3C` | `kart-green-dark` |
| Green Deep | `#064E27` | `kart-green-deep` |
| Mint | `#E8F7EE` | `kart-mint` |
| Lime | `#B8F28C` | `kart-lime` |
| Off-white | `#F6FAF7` | `kart-offwhite` |
| Ink | `#14241B` | `kart-ink` |
| Muted | `#5F7268` | `kart-muted` |
| Line | `#E3EBE6` | `kart-line` |
