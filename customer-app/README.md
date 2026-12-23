# Pakkinti Basket customer app

The shopping app for customers, on Android and iPhone, in English and Telugu: products by delivery area,
search (spoken Telugu names too), recipe kits, cart and coupons, checkout, live order tracking with the
delivery code, replacements, refunds for problems, wallet, khata, regular list, addresses and notifications.

Built with Expo (React Native). It talks to the Pakkinti Basket server in this repository (see `../BACKEND.md`,
"For the iOS and Android apps"). Prices, fees and stock always come from the server.

## Where to get it

- **Android:** the newest `pakkinti-basket.apk` is on the repository's
  [Releases](https://github.com/rabbani590/kart1234/releases/tag/customer-app) page. GitHub builds it after every change here.
- **iPhone and any browser:** open `/app` on the Pakkinti Basket website. On an iPhone, Share > Add to Home Screen.
  Putting it on the App Store needs an Apple Developer account.

## Work on it

```bash
npm install
npm start               # then open it in Expo Go or a simulator
npm run typecheck
npm run check:telugu    # lists texts that have no Telugu yet (add them to src/data/telugu-app.json)
npm run sync            # copies recipes, Telugu texts, Pakkinti AI and the list readers from the website after they change there
npm run build:web       # updates ../public/app; run it after a change and commit the result
```

The phone app uses `https://www.pakkintibasket.in` (and `https://kart1234.vercel.app` when a phone cannot reach it). For another server set `EXPO_PUBLIC_API_URL`
before building; in GitHub it is the repository variable `KART_API_URL`.

Screens are in `src/app` (the file name is the page's address), shared parts in `src/components`,
and server calls, cart and login in `src/lib`.

## Before the Play Store and App Store

- The APK on Releases is signed with Expo's standard test key, which is public. For Google Play, run the GitHub
  workflow "Customer app (Google Play file)", download `app-release.aab` from the "customer-app-play" release and sign it with the shop's private upload key:
  `customer-app/scripts/sign-for-play.sh app-release.aab <key folder> out.aab`. The key is never kept in this
  repository, which is public. Phones with the test version must uninstall it once.
- Login codes are shown on screen until an SMS service is connected.
- Alerts while the app is closed (`src/lib/alerts.ts`) need a Firebase project: `google-services.json` in this folder
  when the app is built, and `FIREBASE_*` in `../.env.example` on the server. Until then order news is in the app's
  Notifications page. Android only; the browser version has none.
