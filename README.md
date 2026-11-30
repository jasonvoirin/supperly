# Supperly

*Working name.* A Voirtek product that plans a household's weekly dinners, gets the plan approved, then fills a cart at each store the household uses (Walmart, Costco, Sam's Club, ...) with the exact products it normally buys there. The user always reviews each cart and pays.

Architecture doc: see "Supperly — Technical Architecture" (Claude Docs).

## What this POC proves

The riskiest part of the product: **filling real store carts from the phone, with live progress**.

| Piece | Where | Status |
|---|---|---|
| Domain models (cart jobs, lines, progress events, connector interface) | `src/app/core/models.ts` | Done |
| Cart-fill engine: stores in parallel, per-item events, cart read-back check | `src/app/core/cart-fill-engine.ts` | Done, unit tested |
| "Fill my carts" progress screen | `src/app/features/fill-carts/` | Done |
| Demo stores (realistic timing, out-of-stock / substitute / pick-one outcomes) | `src/app/connectors/mock-connector.ts` | Done |
| In-app browser connector: hidden store page, sign-in check, add to cart | `src/app/connectors/inapp-browser-connector.ts` | Built, needs on-device verification |
| Store site settings (URLs, button text) | `src/app/connectors/store-site-configs.ts` | Best guesses, **verify on device** |

Not in this POC yet: Firebase login and data, meal planning and the approval flow, product memory and order-history import, search-and-add, the Chrome extension, Kroger API.

## Stack

Angular 22 (standalone, signals) · Ionic 9 · Capacitor 9 · `@capgo/inappbrowser` for the hidden store browser · Vitest.

## Run the web demo

```bash
npm install
npm start            # http://localhost:4200, uses demo stores
npm test             # unit tests
```

## Run on a phone (live stores)

Prerequisites: Xcode (iOS) and/or Android Studio (Android).

```bash
npm run build
npx cap add ios        # first time only
npx cap add android    # first time only
npx cap sync
npx cap open ios       # or: npx cap open android
```

Then, on the device:

1. Put 1–2 real product ids per store in `src/app/core/live-test-items.ts` (instructions in the file), rebuild and `npx cap sync`.
2. Open the app, choose **Live stores**, and tap each store button to **sign in once** inside the app. Supperly never sees the password; the store's sign-in is kept in the app's browser storage.
3. Tap **Fill my carts** and watch the progress screen.
4. Open each store's own app or website and confirm the items are in the cart.

When something doesn't work, it's almost always the store settings: adjust `productUrlTemplate`, `addButtonTexts` or `addedTexts` in `store-site-configs.ts`. Set `isInspectable: true` on the webview (iOS) or use `chrome://inspect` (Android) to see the store page while testing. In production these settings come from the backend so they can be fixed without an app release.

## Ground rules (from the architecture)

- Never store retailer passwords; use the user's own signed-in session.
- Never automate checkout or payment.
- One connector per store platform; every connector implements `StoreConnector`.
- Every cart is checked after filling, and problems are shown item by item.
- Retailer terms of use need legal review before any public release.
