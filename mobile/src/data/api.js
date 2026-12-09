// All Firestore reads and writes for the mobile app live here, so screens stay simple.
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where,
  orderBy, serverTimestamp, writeBatch, onSnapshot, addDoc, Timestamp,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail, updateProfile,
} from 'firebase/auth';
import { auth, db } from '../firebase';
import {
  periodLabel, generateJoinCode, normalizeJoinCode, isValidNewJoinCode, isValidJoinCodeInput,
} from '../lib/periods';

export const FALLBACK_RATES = {
  electricityPerKwh: 11.5,
  waterPerCubicM: 35,
  electricityFixed: 0,
  waterFixed: 0,
};

// ---------- auth and profile ----------

export async function getDefaultRates() {
  try {
    const snap = await getDoc(doc(db, 'settings', 'defaultRates'));
    if (snap.exists()) {
      const d = snap.data();
      return {
        electricityPerKwh: Number(d.electricityPerKwh ?? FALLBACK_RATES.electricityPerKwh),
        waterPerCubicM: Number(d.waterPerCubicM ?? FALLBACK_RATES.waterPerCubicM),
        electricityFixed: Number(d.electricityFixed ?? 0),
        waterFixed: Number(d.waterFixed ?? 0),
      };
    }
  } catch (_e) {
    // fall through to built-in defaults
  }
  return { ...FALLBACK_RATES };
}

export async function signUp({ name, email, password, role }) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(cred.user, { displayName: name.trim() });
  const rates = role === 'tenant' ? null : await getDefaultRates();
  const profile = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role,
    status: 'active',
    cycleStartDay: 1,
    setupDone: role === 'tenant',
    createdAt: serverTimestamp(),
  };
  if (rates) profile.rates = rates;
  if (role === 'landlord') {
    profile.splitMethod = 'equal';
    profile.fixedChargeMode = 'split';
  }
  await setDoc(doc(db, 'users', cred.user.uid), profile);
  return cred.user;
}

export async function logIn(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  const snap = await getDoc(doc(db, 'users', cred.user.uid));
  if (snap.exists() && snap.data().status === 'disabled') {
    await signOut(auth);
    const err = new Error('This account has been disabled. Please contact the administrator.');
    err.code = 'utilitrack/disabled';
    throw err;
  }
  if (snap.exists() && snap.data().role === 'admin') {
    await signOut(auth);
    const err = new Error('Admin accounts use the UtiliTrack admin website, not the mobile app.');
    err.code = 'utilitrack/admin';
    throw err;
  }
  return cred.user;
}

export const logOut = () => signOut(auth);
export const resetPassword = (email) => sendPasswordResetEmail(auth, email.trim());

export function watchProfile(uid, cb, onError) {
  return onSnapshot(doc(db, 'users', uid), (snap) => cb(snap.exists() ? { id: snap.id, ...snap.data() } : null), onError);
}

export function updateMyProfile(uid, data) {
  return updateDoc(doc(db, 'users', uid), data);
}

// ---------- rooms (landlord) ----------

const roomsCol = (uid) => collection(db, 'users', uid, 'rooms');

export function watchRooms(uid, cb) {
  return onSnapshot(query(roomsCol(uid), orderBy('createdAt', 'asc')), (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });
}

export async function getRooms(uid, { activeOnly = true } = {}) {
  const snap = await getDocs(query(roomsCol(uid), orderBy('createdAt', 'asc')));
  const rooms = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return activeOnly ? rooms.filter((r) => r.active !== false) : rooms;
}

export async function saveRoom(uid, roomId, data) {
  const clean = {
    name: data.name.trim(),
    tenantName: (data.tenantName || '').trim(),
    occupants: Number(data.occupants || 0),
    meterType: data.meterType,
    hasElectricSubmeter: data.meterType === 'submetered' && !!data.hasElectricSubmeter,
    hasWaterSubmeter: data.meterType === 'submetered' && !!data.hasWaterSubmeter,
    customPercent: Number(data.customPercent || 0),
    active: data.active !== false,
  };
  if (roomId) {
    const ref = doc(db, 'users', uid, 'rooms', roomId);
    const current = await getDoc(ref);
    const code = current.exists() ? current.data().joinCode : null;
    const batch = writeBatch(db);
    batch.update(ref, clean);
    // Keep the join code's roomName in step with a renamed room (the rules check it).
    if (code && current.data().name !== clean.name) {
      const codeSnap = await getDoc(doc(db, 'joinCodes', code));
      if (codeSnap.exists()) batch.update(codeSnap.ref, { roomName: clean.name });
    }
    await batch.commit();
    return roomId;
  }
  const ref = await addDoc(roomsCol(uid), { ...clean, joinCode: null, tenantUid: null, createdAt: serverTimestamp() });
  return ref.id;
}

// A join code works for 7 days. Short codes are easy to type, and the expiry keeps
// an unused code from staying open forever. The landlord can make a new one at any time.
export const JOIN_CODE_DAYS = 7;

function friendlyCodeError(e) {
  if (e && e.code === 'permission-denied') {
    return new Error('That code is already in use. Pick another code or generate one.');
  }
  return e;
}

/**
 * Creates (or replaces) a room's join code in one atomic batch:
 * the new joinCodes doc, the room's joinCode field, and deletion of the old code,
 * so the previous code stops working at the same moment the new one starts.
 * Pass customCode to let the landlord choose a memorable code (4 letters or digits).
 */
export async function createJoinCode(uid, room, landlordName, customCode) {
  const wanted = customCode ? normalizeJoinCode(customCode) : null;
  if (wanted !== null && !isValidNewJoinCode(wanted)) {
    throw new Error('A join code is exactly 4 letters or numbers, for example 4821 or ROOM.');
  }

  const roomRef = doc(db, 'users', uid, 'rooms', room.id);
  const roomSnap = await getDoc(roomRef);
  if (!roomSnap.exists()) throw new Error('This room no longer exists.');
  const current = roomSnap.data();
  const oldCode = current.joinCode || null;

  const attempts = wanted ? 1 : 25;
  for (let i = 0; i < attempts; i += 1) {
    const code = wanted || generateJoinCode();
    if (code === oldCode) {
      if (wanted) throw new Error('That is already this room’s code.');
      continue;
    }
    const taken = await getDoc(doc(db, 'joinCodes', code));
    if (taken.exists()) {
      if (wanted) throw new Error('That code is already in use. Pick another code or generate one.');
      continue;
    }
    const expiresAt = Timestamp.fromMillis(Date.now() + JOIN_CODE_DAYS * 24 * 60 * 60 * 1000);
    const batch = writeBatch(db);
    batch.set(doc(db, 'joinCodes', code), {
      landlordUid: uid,
      landlordName,
      roomId: room.id,
      roomName: current.name,
      createdAt: serverTimestamp(),
      expiresAt,
    });
    batch.update(roomRef, { joinCode: code });
    if (oldCode) {
      const oldSnap = await getDoc(doc(db, 'joinCodes', oldCode));
      if (oldSnap.exists()) batch.delete(oldSnap.ref);
    }
    try {
      await batch.commit();
      return { code, expiresAt };
    } catch (e) {
      // Another landlord may have taken the same code a moment ago: try a new one.
      if (!wanted && e.code === 'permission-denied' && i < attempts - 1) continue;
      throw friendlyCodeError(e);
    }
  }
  throw new Error('Could not find a free code. Please try again.');
}

/** Details of a room's current code (for showing its expiry). Null if it is gone. */
export async function getJoinCodeInfo(code) {
  if (!code) return null;
  const snap = await getDoc(doc(db, 'joinCodes', code));
  return snap.exists() ? snap.data() : null;
}

// ---------- tenant ----------

export async function joinRoom(uid, rawCode) {
  const code = normalizeJoinCode(rawCode);
  if (!isValidJoinCodeInput(code)) {
    throw new Error('Enter the 4-character code from your landlord.');
  }

  // Check the invitation code.
  const codeSnap = await getDoc(doc(db, 'joinCodes', code));
  if (!codeSnap.exists()) {
    throw new Error('That join code was not found. Check it with your landlord.');
  }
  const { landlordUid, roomId, roomName, landlordName, expiresAt } = codeSnap.data();
  if (!landlordUid || !roomId) {
    throw new Error('This invitation code is incomplete. Ask your landlord for a new one.');
  }
  if (expiresAt?.toMillis && expiresAt.toMillis() < Date.now()) {
    throw new Error('This code has expired. Ask your landlord to generate a new one.');
  }

  // Verify the signed-in user's tenant profile.
  const tenantRef = doc(db, 'users', uid);
  const tenantSnap = await getDoc(tenantRef);
  if (!tenantSnap.exists() || tenantSnap.data().role !== 'tenant') {
    throw new Error('Only tenant accounts can join a room.');
  }
  const tenantProfile = tenantSnap.data();

  // Prevent an already-linked tenant from joining another room.
  if (tenantProfile.landlordUid || tenantProfile.roomId) {
    throw new Error('This tenant account is already linked to a room.');
  }
  const tenantName = tenantProfile.name || '';

  // Update the tenant profile and the landlord's room in one atomic batch.
  // The rules reject it if the room already has a tenant or the code is expired.
  const roomRef = doc(db, 'users', landlordUid, 'rooms', roomId);
  const batch = writeBatch(db);
  batch.update(tenantRef, {
    joinCode: code,
    landlordUid,
    roomId,
    roomName: roomName || '',
    landlordName: landlordName || '',
  });
  batch.update(roomRef, { tenantUid: uid, tenantName });
  try {
    await batch.commit();
  } catch (e) {
    if (e.code === 'permission-denied') {
      throw new Error('This code cannot be used. The room may already have a tenant, or the code was replaced. Ask your landlord for a new code.');
    }
    throw e;
  }

  return { roomName, landlordName };
}

/** The tenant's own room (read-only), for showing room details after joining. */
export async function getTenantRoom(profile) {
  if (!profile.landlordUid || !profile.roomId) return null;
  const snap = await getDoc(doc(db, 'users', profile.landlordUid, 'rooms', profile.roomId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

// ---------- bills and readings ----------

const billsCol = (uid) => collection(db, 'users', uid, 'bills');
export const billId = (periodKey, meterId) => `${periodKey}_${meterId}`;

/** All bills of an owner, newest period first. Filtering by meter happens in the app,
 *  which avoids needing composite indexes. */
export async function getAllBills(uid) {
  const snap = await getDocs(query(billsCol(uid), orderBy('periodKey', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Bills a tenant may see: only their room's bills in their landlord's account. */
export async function getTenantBills(profile) {
  const snap = await getDocs(query(billsCol(profile.landlordUid), where('roomId', '==', profile.roomId)));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.periodKey < b.periodKey ? 1 : -1));
}

/** Bills for the signed-in user's role. */
export function getMyBills(profile) {
  return profile.role === 'tenant' ? getTenantBills(profile) : getAllBills(profile.id);
}

/**
 * Live version of getMyBills: calls cb with the current bills now and again whenever
 * Firestore changes (for example when the landlord marks a bill as paid).
 * Landlord and tenant both read the same document users/{landlordUid}/bills/{periodKey}_{roomId}.
 * Returns the unsubscribe function.
 */
export function watchMyBills(profile, cb, onError) {
  const isTenant = profile.role === 'tenant';
  if (isTenant && (!profile.landlordUid || !profile.roomId)) {
    cb([]);
    return () => {};
  }
  const q = isTenant
    ? query(billsCol(profile.landlordUid), where('roomId', '==', profile.roomId))
    : query(billsCol(profile.id), orderBy('periodKey', 'desc'));
  return onSnapshot(q, (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (isTenant) list.sort((a, b) => (a.periodKey < b.periodKey ? 1 : -1));
    cb(list);
  }, (e) => onError?.(e));
}

function readingDocs(uid, periodKey, meterId, bill) {
  const out = [];
  for (const utility of ['electricity', 'water']) {
    const u = bill[utility];
    if (!u || u.current === undefined) continue; // shared rooms have no reading
    out.push({
      ref: doc(db, 'users', uid, 'readings', `${periodKey}_${meterId}_${utility}`),
      data: {
        meterId, utility, periodKey, periodLabel: periodLabel(periodKey),
        previous: u.previous, current: u.current,
        consumption: utility === 'electricity' ? u.kwh : u.m3,
        isEstimate: !!u.isEstimate, meterReset: !!u.meterReset,
        readAt: serverTimestamp(), createdAt: serverTimestamp(),
      },
    });
  }
  return out;
}

/** Saves one or more bill drafts (and their readings) for a period in one batch. */
export async function saveBills(uid, periodKey, drafts, existingStatus = {}, existingPaidAt = {}) {
  const batch = writeBatch(db);
  for (const draft of drafts) {
    const id = billId(periodKey, draft.meterId);
    batch.set(doc(billsCol(uid), id), {
      ...draft,
      ownerUid: uid,
      periodKey,
      periodLabel: periodLabel(periodKey),
      // Re-saving a period (edited readings) keeps each bill's payment status.
      status: existingStatus[id] || 'unpaid',
      paidAt: existingStatus[id] === 'paid' ? (existingPaidAt[id] || serverTimestamp()) : null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const r of readingDocs(uid, periodKey, draft.meterId, draft)) batch.set(r.ref, r.data);
  }
  await batch.commit();
}

/** Deletes every bill and reading of a period (only allowed for the latest period). */
export async function deletePeriod(uid, periodKey) {
  const bills = (await getAllBills(uid)).filter((b) => b.periodKey === periodKey);
  const readings = await getDocs(query(collection(db, 'users', uid, 'readings'), where('periodKey', '==', periodKey)));
  const batch = writeBatch(db);
  bills.forEach((b) => batch.delete(doc(billsCol(uid), b.id)));
  readings.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'users', uid, 'summaries', periodKey));
  await batch.commit();
}

/**
 * Marks a bill paid or unpaid on the one shared bill document in Firestore.
 * Only the bill's owner (household or landlord) may do this; the rules enforce it.
 * paidAt records when it was marked paid (null when set back to unpaid).
 */
export function setBillStatus(uid, id, status) {
  if (status !== 'paid' && status !== 'unpaid') throw new Error('Unknown payment status.');
  return updateDoc(doc(billsCol(uid), id), {
    status,
    paidAt: status === 'paid' ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  });
}

export function saveSummary(uid, periodKey, summary) {
  return setDoc(doc(db, 'users', uid, 'summaries', periodKey), { ...summary, generatedAt: serverTimestamp() });
}

// ---------- notices ----------

export async function getNotices(role) {
  // The audience filter is part of the query because the rules only allow 'all' or the user's role.
  const snap = await getDocs(query(
    collection(db, 'notices'),
    where('published', '==', true),
    where('audience', 'in', ['all', role]),
  ));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

// ---------- helpers on bill lists ----------

/** Units history for one meter and utility, newest first, before a given period. */
export function unitsHistory(bills, meterId, utility, beforeKey) {
  const field = utility === 'electricity' ? 'kwh' : 'm3';
  return bills
    .filter((b) => b.meterId === meterId && b.periodKey < beforeKey && b[utility] && b[utility].current !== undefined)
    .map((b) => Number(b[utility][field]));
}

/** The last bill for a meter before a period (for the auto-filled previous reading). */
export function lastBillBefore(bills, meterId, beforeKey) {
  return bills.find((b) => b.meterId === meterId && b.periodKey < beforeKey) || null;
}

/** Latest period key among an owner's bills. */
export function latestPeriod(bills) {
  return bills.length ? bills.reduce((m, b) => (b.periodKey > m ? b.periodKey : m), bills[0].periodKey) : null;
}