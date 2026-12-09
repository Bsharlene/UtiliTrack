// Creates demo accounts and three months of bills so you can demo UtiliTrack quickly.
// Needs admin/serviceAccountKey.json (see README, "Optional: Admin SDK").
//
//   node seed-demo.js
//
// Accounts created (password for all: utilitrack123):
//   admin@utilitrack.demo      admin (for the admin website)
//   household@utilitrack.demo  household with 3 months of bills
//   landlord@utilitrack.demo   landlord with 4 rooms and 3 months of split bills
//   tenant@utilitrack.demo     tenant linked to Room C
// Running it again resets these demo accounts' data.

const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');

const PASSWORD = 'utilitrack123';
const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(__dirname, 'serviceAccountKey.json');

if (process.env.FIRESTORE_EMULATOR_HOST) {
  initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-utilitrack' });
} else if (fs.existsSync(keyPath)) {
  initializeApp({ credential: cert(JSON.parse(fs.readFileSync(keyPath, 'utf8'))) });
} else {
  console.error('Missing admin/serviceAccountKey.json. See README, "Optional: Admin SDK".');
  process.exit(1);
}
const auth = getAuth();
const db = getFirestore();

const RATES = { electricityPerKwh: 11.5, electricityFixed: 40, waterPerCubicM: 35, waterFixed: 0 };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const label = (key) => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
function lastPeriods(n) {
  const out = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

async function ensureUser(email, name) {
  let user;
  try {
    user = await auth.getUserByEmail(email);
    await auth.updateUser(user.uid, { password: PASSWORD, displayName: name, disabled: false });
  } catch (e) {
    user = await auth.createUser({ email, password: PASSWORD, displayName: name });
  }
  await db.recursiveDelete(db.doc(`users/${user.uid}`));
  return user.uid;
}

async function main() {
  // Reuse the exact billing math the app uses.
  const billing = await import(pathToFileURL(path.join(__dirname, '..', 'mobile', 'src', 'lib', 'billing.js')).href);
  const periods = lastPeriods(3);
  const created = Timestamp.now();

  // Admin
  const adminUid = await ensureUser('admin@utilitrack.demo', 'UtiliTrack Admin');
  await db.doc(`users/${adminUid}`).set({ name: 'UtiliTrack Admin', email: 'admin@utilitrack.demo', role: 'admin', status: 'active', createdAt: created });
  await db.doc('settings/defaultRates').set({ ...RATES, electricityFixed: 40, updatedAt: FieldValue.serverTimestamp(), updatedBy: adminUid, updatedByName: 'UtiliTrack Admin' });
  await db.collection('notices').doc('demo-welcome').set({
    title: 'Welcome to UtiliTrack', body: 'Enter your meter readings at the end of each billing cycle to get your bill.',
    audience: 'all', published: true, createdAt: created, createdBy: adminUid,
  });

  // Household: the plan's worked example is the latest month (240 kWh, 18 m³ = ₱3,430.00).
  const houseUid = await ensureUser('household@utilitrack.demo', 'Ana Reyes');
  await db.doc(`users/${houseUid}`).set({
    name: 'Ana Reyes', email: 'household@utilitrack.demo', role: 'household', status: 'active',
    cycleStartDay: 1, setupDone: true, rates: RATES, createdAt: created,
  });
  const houseReadings = [[12010, 12230, 811, 827], [12230, 12450, 827, 845], [12450, 12690, 845, 863]];
  for (let i = 0; i < periods.length; i += 1) {
    const [ep, ec, wp, wc] = houseReadings[i];
    const { bill } = billing.computeHouseholdBill({ electricity: { previous: ep, current: ec }, water: { previous: wp, current: wc }, rates: RATES });
    await db.doc(`users/${houseUid}/bills/${periods[i]}_main`).set({
      ...bill, ownerUid: houseUid, periodKey: periods[i], periodLabel: label(periods[i]),
      status: i < periods.length - 1 ? 'paid' : 'unpaid', createdAt: created, updatedAt: created,
    });
  }

  // Landlord with the plan's boarding house example as the latest month (₱6,940.00 electricity).
  const landUid = await ensureUser('landlord@utilitrack.demo', 'Ben Santos');
  await db.doc(`users/${landUid}`).set({
    name: 'Ben Santos', email: 'landlord@utilitrack.demo', role: 'landlord', status: 'active',
    cycleStartDay: 1, setupDone: true, rates: RATES, splitMethod: 'equal', fixedChargeMode: 'split', createdAt: created,
  });
  const roomDefs = [
    { id: 'roomA', name: 'Room A', tenantName: 'Carlo', occupants: 1, meterType: 'submetered', hasElectricSubmeter: true, hasWaterSubmeter: false },
    { id: 'roomB', name: 'Room B', tenantName: 'Dina', occupants: 2, meterType: 'submetered', hasElectricSubmeter: true, hasWaterSubmeter: false },
    { id: 'roomC', name: 'Room C', tenantName: 'Ella', occupants: 2, meterType: 'shared', hasElectricSubmeter: false, hasWaterSubmeter: false },
    { id: 'roomD', name: 'Room D', tenantName: 'Fred', occupants: 3, meterType: 'shared', hasElectricSubmeter: false, hasWaterSubmeter: false },
  ];
  for (const [i, r] of roomDefs.entries()) {
    const { id, ...data } = r;
    await db.doc(`users/${landUid}/rooms/${id}`).set({
      ...data, customPercent: 0, active: true, joinCode: id === 'roomC' ? 'DEMO3C' : null, tenantUid: null,
      createdAt: Timestamp.fromMillis(created.toMillis() + i),
    });
  }
  const main = [[30000, 30560, 2000, 2060], [30560, 31130, 2060, 2118], [31130, 31730, 2118, 2180]];
  const subA = [[5000, 5140], [5140, 5285], [5285, 5435]];
  const subB = [[7000, 7120], [7120, 7245], [7245, 7375]];
  for (let i = 0; i < periods.length; i += 1) {
    const res = billing.computeBoardingHouseBills({
      rooms: roomDefs, rates: RATES, splitMethod: 'equal', fixedChargeMode: 'split',
      readings: {
        electricity: {
          main: { previous: main[i][0], current: main[i][1] },
          rooms: { roomA: { previous: subA[i][0], current: subA[i][1] }, roomB: { previous: subB[i][0], current: subB[i][1] } },
        },
        water: { main: { previous: main[i][2], current: main[i][3] }, rooms: {} },
      },
    });
    if (!res.mainBill) throw new Error(JSON.stringify(res.errors));
    for (const b of [res.mainBill, ...res.roomBills]) {
      await db.doc(`users/${landUid}/bills/${periods[i]}_${b.meterId}`).set({
        ...b, ownerUid: landUid, periodKey: periods[i], periodLabel: label(periods[i]),
        status: i < periods.length - 1 ? 'paid' : 'unpaid', createdAt: created, updatedAt: created,
      });
    }
    if (i === periods.length - 1) console.log(`Landlord latest main electricity bill: ${billing.formatPeso(res.mainBill.electricity.amount)}`);
  }
  await db.doc('joinCodes/DEMO3C').set({ landlordUid: landUid, landlordName: 'Ben Santos', roomId: 'roomC', roomName: 'Room C', createdAt: created });

  // Tenant in Room C
  const tenUid = await ensureUser('tenant@utilitrack.demo', 'Ella Cruz');
  await db.doc(`users/${tenUid}`).set({
    name: 'Ella Cruz', email: 'tenant@utilitrack.demo', role: 'tenant', status: 'active', setupDone: true,
    landlordUid: landUid, roomId: 'roomC', roomName: 'Room C', landlordName: 'Ben Santos', joinCode: 'DEMO3C', createdAt: created,
  });

  console.log(`Demo data ready for ${periods.map(label).join(', ')}. Password for all demo accounts: ${PASSWORD}`);
}

main().then(() => process.exit(0)).catch((err) => { console.error(err); process.exit(1); });
