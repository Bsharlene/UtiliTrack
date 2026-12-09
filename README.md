# UtiliTrack: Utility Billing Calculator and Tracker

UtiliTrack turns electricity and water meter readings into accurate bills, saves every bill, and shows how usage changes from cycle to cycle. Boarding house landlords can split a main bill across sub-metered and shared rooms. A companion admin website lets the system owner see users, monitor records, set default rates and post notices.

| Part | Tech | Folder |
|---|---|---|
| Mobile app | JavaScript, React Native, Expo SDK 58, React Navigation | `mobile/` |
| Admin website | HTML, W3.CSS, vanilla JavaScript, Node.js (Express) | `admin/` |
| Backend | Firebase Authentication (email and password), Cloud Firestore | `firestore.rules` |

---

## What's inside

```
utilitrack/
├── README.md                  ← you are here
├── firestore.rules            ← security rules (paste into Firebase console)
├── firebase.json              ← lets the Firebase CLI deploy the rules (optional)
├── firestore.indexes.json     ← no composite indexes needed
├── mobile/                    ← Expo app (open in Expo Go)
│   ├── App.js
│   ├── src/firebase.js        ← PASTE YOUR FIREBASE CONFIG HERE
│   ├── src/lib/billing.js     ← all billing math (centavo-safe), unit tested
│   ├── src/lib/periods.js     ← billing period helpers (YYYY-MM keys)
│   ├── src/data/api.js        ← every Firestore read and write
│   ├── src/context/           ← signed-in user and profile
│   ├── src/navigation/        ← auth stack, tabs, pushed screens
│   ├── src/components/        ← UI kit, meter input, bill breakdown, bar chart
│   ├── src/screens/           ← all screens
│   └── tests/billing.test.mjs ← worked examples: ₱3,430.00 and ₱6,940.00
├── admin/                     ← admin website
│   ├── server.js              ← Express server (+ optional Admin SDK API)
│   ├── seed-demo.js           ← optional demo accounts and bills
│   └── public/
│       ├── index.html         ← admin login
│       ├── dashboard.html, users.html, records.html, rates.html, notices.html
│       ├── js/firebase-config.js  ← PASTE YOUR FIREBASE CONFIG HERE
│       ├── js/firebase.js, auth-guard.js, nav.js, util.js
│       └── css/style.css
└── rules-tests/               ← optional automated tests of firestore.rules
```

---

## 1. Before you start

- **Node.js 20 or newer** (`node -v`) and **Git**.
- **VS Code**.
- **Expo Go** on your phone (Play Store or App Store). This project uses **Expo SDK 58**, so use the latest Expo Go. If Expo Go says the project is incompatible, update Expo Go.
- A **Google account** for Firebase (the free Spark plan is enough).

## 2. Firebase setup (about 10 minutes)

1. Go to <https://console.firebase.google.com> and click **Create a project**. Name it, for example, `utilitrack`. Google Analytics is not needed. If you already created a Firebase project under another name (for example from the Eldroid days), keep using it: the project name inside Firebase does not have to match the app name.
2. **Authentication:** Build → Authentication → Get started → Sign-in method → **Email/Password** → Enable → Save.
3. **Firestore:** Build → Firestore Database → Create database → choose a location near you (for example `asia-southeast1`, Singapore) → start in **production mode**.
4. **Security rules:** Firestore Database → **Rules** tab → delete what is there → paste the whole of `firestore.rules` → **Publish**.
5. **Web app config:** Project settings (gear icon) → General → Your apps → click the **`</>`** (Web) icon → name it `utilitrack-web` → Register app (no hosting needed). Copy the `firebaseConfig` object.
6. Paste that config into **both** files, replacing the placeholder values:
   - `mobile/src/firebase.js`
   - `admin/public/js/firebase-config.js`

> Firebase web keys are not secret; the security rules are what protect the data. Still, publish the rules (step 4) before sharing the app.

## 3. Run the mobile app

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iPhone). Your phone and computer must be on the same Wi-Fi. If it cannot connect, try `npx expo start --tunnel`.

Run the billing tests any time:

```bash
npm test        # 11 tests, including both worked examples from the plan
```

## 4. Run the admin website

```bash
cd admin
npm install
npm start       # http://localhost:3000
```

## 5. Create the first admin

No screen in either app can create an admin (by design).

1. Sign up a normal account in the mobile app (any account type), or in Firebase console → Authentication → Add user.
2. Firebase console → Firestore Database → `users` → open that user's document.
   - If the user signed up in the app, change the field `role` to `admin`.
   - If you added the user in the Authentication tab, create a document in `users` whose **Document ID is the user's UID** (copy it from the Authentication tab) with fields `name` (string), `email` (string), `role` = `admin` (string), `status` = `active` (string).
3. Log in at <http://localhost:3000> with that email and password.
4. Go to **Default rates** and click **Save** once, so `settings/defaultRates` exists. New users get these rates.

Admin accounts cannot use the mobile app; they use the website.

## 6. Optional: Firebase Admin SDK (server features and demo data)

With a service account key, the Node.js server can also block a disabled user's login in Firebase Authentication, and you can load demo data.

1. Firebase console → Project settings → **Service accounts** → **Generate new private key**.
2. Save the downloaded file as `admin/serviceAccountKey.json`. **Never commit this file** (it is already in `.gitignore`).
3. Restart `npm start`. The console shows `Firebase Admin SDK: enabled`.
4. Load demo data (optional):

   ```bash
   cd admin
   node seed-demo.js
   ```

   This creates four accounts, all with password `utilitrack123`:

   | Email | Role | What it has |
   |---|---|---|
   | `admin@utilitrack.demo` | admin | Use on the admin website |
   | `household@utilitrack.demo` | household | 3 months of bills; latest is the plan's ₱3,430.00 example |
   | `landlord@utilitrack.demo` | landlord | 4 rooms, 3 months of split bills; latest electricity is the plan's ₱6,940.00 example |
   | `tenant@utilitrack.demo` | tenant | Linked to Room C; join code `DEMO3C` |

Without the key, everything else still works: disabling a user sets `status: "disabled"` in Firestore, and the app blocks that account at login.

## 6b. Logo and design (Premium Dark Glass)

Your UtiliTrack logo is already built in. It was not redrawn or recolored; it was only trimmed and resized:

| File | Used for |
|---|---|
| `admin/public/img/logo.png` | Admin sidebar and login page |
| `admin/public/img/favicon.png` | Browser tab icon |
| `mobile/assets/logo.png` | Logo on the app's welcome, login and home screens |
| `mobile/assets/icon.png`, `android-icon-*.png`, `splash-icon.png`, `favicon.png` | App icon, Android icon, splash screen, web icon |

To change the logo later, replace those files and keep the same names.

**Design system.** Dark glass look with these colors: Midnight `#080D12`, Navy `#0B1119`, Dark Teal `#10252B`, Mint `#40DCC0` (main accent), Violet `#8B7CFF`, White `#F5F7FA`, Gray `#929DA8`. Electricity is yellow `#FFC94D` and water is blue `#4FB8FF` to match the logo. Headings use Poppins and body text uses Inter.

- Mobile styles live in `mobile/src/components/ui.js` (colors, fonts, Card, HeroCard, Button, Field with show/hide password, Banner, Tag, Brand and more).
- Admin styles live in `admin/public/css/style.css` (all colors are CSS variables at the top). The sidebar, top bar, notification bell and profile menu are drawn by `admin/public/js/nav.js`. Styled toasts and confirmation dialogs are in `admin/public/js/util.js`.
- Animations are short and turn off when the device's "reduce motion" setting is on. Buttons and links show a visible focus ring for keyboard users.

**New mobile packages** (already in `package.json`; run `npm install` once after updating): `expo-font`, `@expo-google-fonts/poppins`, `@expo-google-fonts/inter`, `expo-linear-gradient`, `expo-splash-screen`, `@expo/vector-icons`. The admin website needs no new packages; its fonts load from Google Fonts.

## 7. Suggested demo (5 minutes)

1. **Household:** log in as `household@utilitrack.demo`. Home shows this period. Open **Summary**: electricity up 20 kWh (+9.1%) versus last cycle. Open **History** → **View usage chart**.
2. **New reading:** on the **Read** tab, try a current reading lower than the previous one to show validation, then tick "Meter was reset or replaced". Show the live preview and **Estimate** button.
3. **Landlord:** log in as `landlord@utilitrack.demo`. **Rooms** tab shows sub-metered and shared rooms and the split method. Open the latest bill from **History**: room shares, unbilled common usage, and "✓ Room totals match the main bill".
4. **Tenant:** log in as `tenant@utilitrack.demo` to show the read-only room bills.
5. **Admin:** at <http://localhost:3000>, log in as `admin@utilitrack.demo`. Show the dashboard, open a user, post a **Notice**, then pull down to refresh the app's Home screen to see the banner. Disable an account and show that it can no longer log in.

## 8. How the billing works

- **Consumption** = current − previous. Previous is auto-filled from the last saved bill for that meter. Lower-than-previous is rejected unless "Meter was reset or replaced" is ticked.
- **Amount** = consumption × rate + fixed charge. All money is computed in whole centavos, so there are no floating point errors.
- The rates used are **copied into each bill**, so changing rates later never changes old bills.
- **Boarding house:** sub-metered rooms pay their own usage. Common usage = main − sum of sub-meters, split among shared rooms equally, per occupant, or by custom % (must total 100%). Fixed charges are split equally across rooms or kept by the landlord. Leftover centavos go to the last room, so room totals + unbilled common usage + landlord-kept fixed charges always equal the main bill. If sub-meters add up to more than the main meter, saving is blocked.
- **Estimates:** average of the last 3 bills for that meter. The estimated reading is saved as previous + estimate, so the next actual reading automatically corrects any over- or under-estimate.
- **Only the latest period** can be edited or deleted, so history stays consistent.

## 9. Firestore data model

| Path | Contents |
|---|---|
| `users/{uid}` | name, email, role, status, cycleStartDay, rates, setupDone; landlords: splitMethod, fixedChargeMode; tenants: landlordUid, roomId, roomName, landlordName, joinCode |
| `users/{uid}/rooms/{roomId}` | name, tenantName, occupants, meterType, hasElectricSubmeter, hasWaterSubmeter, customPercent, joinCode, active |
| `users/{uid}/readings/{period_meter_utility}` | one meter reading |
| `users/{uid}/bills/{periodKey_meterId}` | one bill per meter per period (e.g. `2026-12_main`, `2026-12_roomA`) |
| `users/{uid}/summaries/{periodKey}` | billing cycle summary |
| `joinCodes/{code}` | landlordUid, roomId, roomName, landlordName |
| `settings/defaultRates` | default rates set by the admin |
| `notices/{id}` | title, body, audience, published |

No composite indexes are needed: lists are filtered in the app.

## 10. Testing checklist

| Check | How |
|---|---|
| Household example returns ₱3,430.00 | `cd mobile && npm test` |
| Boarding house example returns ₱6,940.00 with matching room totals | `npm test` (also shown in the app's bill preview) |
| Current below previous is rejected unless meter reset is ticked | `npm test`, and try it on the Read tab |
| Changing rates does not change saved bills | Change rates in Profile, reopen an old bill |
| First cycle shows "No previous cycle to compare" | `npm test`, and the Summary of a new account |
| Tenant cannot read another room; household cannot read other users | `cd rules-tests && npm install && npm test` (needs Java), or the Firebase Rules Playground |
| Non-admin is signed out of the admin website | Log in on the website with a household account |
| Disabled account cannot log in to the app | Disable it on the Users page, then try to log in |

The automated rules tests in `rules-tests/` run 9 scenarios against the Firestore emulator. They need Java 11+ installed.

## 11. Put it on GitHub

```bash
cd utilitrack
git init
git add .
git commit -m "UtiliTrack: mobile app, admin website, Firestore rules"
git branch -M main
git remote add origin https://github.com/<your-username>/utilitrack.git
git push -u origin main
```

Create the empty repository on GitHub first. `node_modules` and `serviceAccountKey.json` are ignored.

## 12. Troubleshooting

| Problem | Fix |
|---|---|
| App shows "Firebase is not set up yet" | Paste your config into `mobile/src/firebase.js` and save. |
| "Missing or insufficient permissions" / permission-denied | Publish `firestore.rules` (section 2, step 4). On the admin site, check the account's `role` is exactly `admin`. |
| Expo Go says the project needs a newer or older SDK | Update Expo Go from the store. This project is on SDK 58. |
| Phone cannot reach the dev server | Same Wi-Fi, or run `npx expo start --tunnel`. |
| Admin page stays blank | Open the browser console (F12). Usually the config in `admin/public/js/firebase-config.js` is still the placeholder. |
| App still shows the old look or "Unable to resolve module expo-font" (or another new package) | In the `mobile` folder run `npm install`, then `npx expo start -c` to clear the cache. |
| Admin website still shows the old look | Press Ctrl+F5 in the browser to reload without the cache. |
| A user can still log in after being disabled | Without the Admin SDK, the app blocks them right after sign-in, using the Firestore status. With the Admin SDK (section 6) the login itself is blocked. |

## 13. Notes on the plan

Everything in the plan is built, with these small choices:

- **Charts** use a small built-in bar chart (`src/components/BarChart.js`) instead of `react-native-chart-kit`, so there are no extra packages to break in Expo Go.
- **Share summary** shares the summary as text through the phone's share sheet instead of a screenshot.
- **Tenant "mark as seen"** is not included, because tenants are read-only in the security rules. The landlord's Paid/Unpaid toggle is visible to the tenant.
