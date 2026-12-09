import test, { before, after, beforeEach } from 'node:test';
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, collectionGroup, deleteDoc } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'utilitrack-test', firestore: { rules: fs.readFileSync('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/admin'), { role: 'admin', status: 'active', name: 'Admin' });
    await setDoc(doc(db, 'users/land'), { role: 'landlord', status: 'active' });
    await setDoc(doc(db, 'users/house'), { role: 'household', status: 'active' });
    await setDoc(doc(db, 'users/ten'), { role: 'tenant', status: 'active' });
    await setDoc(doc(db, 'users/ten2'), { role: 'tenant', status: 'active', landlordUid: 'land', roomId: 'roomB', joinCode: 'BBBBBB' });
    await setDoc(doc(db, 'users/dis'), { role: 'household', status: 'disabled' });
    await setDoc(doc(db, 'users/land/rooms/roomA'), { name: 'A' });
    await setDoc(doc(db, 'users/land/rooms/roomB'), { name: 'B' });
    await setDoc(doc(db, 'users/land/bills/2026-12_roomA'), { roomId: 'roomA', total: 100 });
    await setDoc(doc(db, 'users/land/bills/2026-12_roomB'), { roomId: 'roomB', total: 200 });
    await setDoc(doc(db, 'users/land/bills/2026-12_main'), { roomId: null, total: 300 });
    await setDoc(doc(db, 'users/house/bills/2026-12_main'), { roomId: null, total: 3430 });
    await setDoc(doc(db, 'joinCodes/AAAAAA'), { landlordUid: 'land', roomId: 'roomA' });
    await setDoc(doc(db, 'notices/n1'), { published: true, title: 'x', body: 'b', audience: 'all' });
    await setDoc(doc(db, 'notices/n2'), { published: false, title: 'y', body: 'b', audience: 'all' });
  });
});
const as = (uid) => env.authenticatedContext(uid).firestore();

test('sign up cannot create admin', async () => {
  await assertFails(setDoc(doc(as('new1'), 'users/new1'), { role: 'admin', status: 'active' }));
  await assertSucceeds(setDoc(doc(as('new2'), 'users/new2'), { role: 'household', status: 'active', name: 'n' }));
});
test('owner cannot change own role or status', async () => {
  await assertFails(updateDoc(doc(as('house'), 'users/house'), { role: 'admin' }));
  await assertFails(updateDoc(doc(as('house'), 'users/house'), { status: 'active2' }));
  await assertSucceeds(updateDoc(doc(as('house'), 'users/house'), { cycleStartDay: 5 }));
});
test('household cannot read another user', async () => {
  await assertFails(getDoc(doc(as('house'), 'users/land')));
  await assertFails(getDocs(collection(as('house'), 'users/land/bills')));
});
test('tenant joins with a valid code only', async () => {
  await assertFails(updateDoc(doc(as('ten'), 'users/ten'), { joinCode: 'AAAAAA', landlordUid: 'land', roomId: 'roomB' }));
  await assertFails(updateDoc(doc(as('ten'), 'users/ten'), { joinCode: 'ZZZZZZ', landlordUid: 'land', roomId: 'roomA' }));
  await assertSucceeds(updateDoc(doc(as('ten'), 'users/ten'), { joinCode: 'AAAAAA', landlordUid: 'land', roomId: 'roomA', roomName: 'A' }));
});
test('tenant sees only their room bills', async () => {
  const db = as('ten2');
  const snap = await assertSucceeds(getDocs(query(collection(db, 'users/land/bills'), where('roomId', '==', 'roomB'))));
  if (snap.size !== 1) throw new Error('expected 1');
  await assertFails(getDocs(query(collection(db, 'users/land/bills'), where('roomId', '==', 'roomA'))));
  await assertFails(getDoc(doc(db, 'users/land/bills/2026-12_main')));
  await assertFails(setDoc(doc(db, 'users/land/bills/2026-12_roomB'), { roomId: 'roomB', total: 0 }));
  await assertSucceeds(getDoc(doc(db, 'users/land/rooms/roomB')));
  await assertFails(getDoc(doc(db, 'users/land/rooms/roomA')));
});
test('disabled account cannot write', async () => {
  await assertFails(setDoc(doc(as('dis'), 'users/dis/bills/2026-12_main'), { total: 1 }));
  await assertSucceeds(setDoc(doc(as('house'), 'users/house/bills/2026-11_main'), { total: 1, roomId: null }));
});
test('admin reads all, edits status only, manages rates and notices', async () => {
  const db = as('admin');
  await assertSucceeds(getDocs(collection(db, 'users')));
  await assertSucceeds(getDocs(collectionGroup(db, 'bills')));
  await assertSucceeds(getDocs(collectionGroup(db, 'rooms')));
  await assertSucceeds(updateDoc(doc(db, 'users/house'), { status: 'disabled' }));
  await assertFails(updateDoc(doc(db, 'users/house'), { role: 'admin' }));
  await assertSucceeds(setDoc(doc(db, 'settings/defaultRates'), { electricityPerKwh: 12, waterPerCubicM: 35, electricityFixed: 0, waterFixed: 0 }));
  await assertFails(setDoc(doc(as('house'), 'settings/defaultRates'), { electricityPerKwh: 1 }));
  await assertFails(getDocs(collectionGroup(as('house'), 'bills')));
});
test('notices: users see published only', async () => {
  await assertSucceeds(getDocs(query(collection(as('house'), 'notices'), where('published', '==', true))));
  await assertFails(getDocs(collection(as('house'), 'notices')));
  await assertFails(setDoc(doc(as('house'), 'notices/n3'), { published: true }));
});
test('join codes: landlord creates for own room', async () => {
  await assertSucceeds(setDoc(doc(as('land'), 'joinCodes/CCCCCC'), { landlordUid: 'land', roomId: 'roomA' }));
  await assertFails(setDoc(doc(as('house'), 'joinCodes/DDDDDD'), { landlordUid: 'land', roomId: 'roomA' }));
  await assertSucceeds(getDoc(doc(as('ten'), 'joinCodes/AAAAAA')));
  await assertSucceeds(getDoc(doc(as('land'), 'joinCodes/NOPE00')));
  await assertSucceeds(deleteDoc(doc(as('land'), 'joinCodes/AAAAAA')));
});

test('rates and notices are validated', async () => {
  const db = as('admin');
  await assertFails(setDoc(doc(db, 'settings/defaultRates'), { electricityPerKwh: -1, waterPerCubicM: 35, electricityFixed: 0, waterFixed: 0 }));
  await assertFails(setDoc(doc(db, 'settings/defaultRates'), { electricityPerKwh: '12', waterPerCubicM: 35, electricityFixed: 0, waterFixed: 0 }));
  await assertFails(setDoc(doc(db, 'settings/defaultRates'), { electricityPerKwh: 12 }));
  await assertSucceeds(setDoc(doc(db, 'notices/n9'), { title: 'Hi', body: 'Msg', audience: 'tenant', published: true }));
  await assertFails(setDoc(doc(db, 'notices/n8'), { title: '', body: 'Msg', audience: 'all', published: true }));
  await assertFails(setDoc(doc(db, 'notices/n7'), { title: 'Hi', body: 'Msg', audience: 'everyone', published: true }));
  await assertSucceeds(updateDoc(doc(db, 'notices/n1'), { published: false }));
  await assertSucceeds(deleteDoc(doc(db, 'notices/n2')));
});
