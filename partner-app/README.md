# Pakkinti Basket Partner

One phone app (Android and iPhone) with two logins:

- **Rider:** go online, accept orders, pick up, deliver with the customer's code, take cash, see pay. English and Telugu.
- **Store:** orders, stock and prices, customers (CRM), riders, khata, refunds, sales, hours, and voice commands (the mic button). English.

New partners tap **Register** on the login screen (`src/apply/`), send their details and photos of their papers, and can
log in after the admin approves them on `/admin/partners`. English and Telugu.

Built with Expo (React Native). It talks to the Pakkinti Basket server in this repository (`/api/rider/*` and
`/api/owner/*`, see `../BACKEND.md`).

## Where to get it

- **Android:** the newest `pakkinti-basket-partner.apk` is on the repository's
  [Releases](https://github.com/rabbani590/kart1234/releases/tag/partner-app) page. GitHub builds it after every change here.
- **iPhone and any browser:** open `/partner` on the Pakkinti Basket website. On an iPhone, Share > Add to Home Screen.
  An App Store version needs an Apple Developer account.

## Work on it

```bash
npm install
npm start            # then open it in Expo Go or a simulator
npm run typecheck
npm run build:web    # updates ../public/partner; run it after a change and commit the result
```

The phone app uses `https://www.pakkintibasket.in`. For another server set `EXPO_PUBLIC_API_URL`
before building; in GitHub it is the repository variable `KART_API_URL`.

## Before the Play Store

- The APK on Releases is signed with Expo's standard test key, which is public. For Google Play, run the GitHub
  workflow "Partner app (Google Play file)", download `app-release.aab` from the "partner-app-play" release and sign it with the shop's private upload key, the same key and
  script as the customer app: `customer-app/scripts/sign-for-play.sh app-release.aab <key folder> out.aab`. The key is
  never kept in this repository, which is public. Phones with the test version must uninstall it once.
- Play's rules the app depends on: `src/rider/LocationAsk.tsx` (the reason, before the phone asks for location; keep
  its wording) and `src/Account.tsx` (privacy policy, deleting the account).
- Order alerts work while the app is open. Alerts with the app closed (`src/alerts.ts`) need a
  Firebase project: `google-services.json` in this folder when the app is built, and `FIREBASE_*` in
  `../.env.example` on the server. Android only; the browser version has none.
