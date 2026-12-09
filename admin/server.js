// UtiliTrack admin website server.
// Serves the static admin pages in public/ and, optionally, one admin-only API
// that uses the Firebase Admin SDK to disable or enable a user's login.
//
//   npm install
//   npm start            -> http://localhost:3000
//
// The Admin SDK part is optional. To turn it on, download a service account key
// (Firebase console > Project settings > Service accounts > Generate new private key),
// save it as admin/serviceAccountKey.json, and restart. Never commit that file.

const path = require('path');
const fs = require('fs');
const express = require('express');

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json());

// ---------- optional Firebase Admin SDK ----------
let adminSdk = null;
const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(__dirname, 'serviceAccountKey.json');
if (fs.existsSync(keyPath)) {
  try {
    const { initializeApp, cert } = require('firebase-admin/app');
    const { getAuth } = require('firebase-admin/auth');
    const { getFirestore, FieldValue } = require('firebase-admin/firestore');
    initializeApp({ credential: cert(JSON.parse(fs.readFileSync(keyPath, 'utf8'))) });
    adminSdk = { auth: getAuth(), db: getFirestore(), FieldValue };
    console.log('Firebase Admin SDK: enabled (disable/enable also blocks Firebase Authentication login).');
  } catch (err) {
    console.warn('Firebase Admin SDK: could not start:', err.message);
  }
} else {
  console.log('Firebase Admin SDK: off (optional). Disabling a user only sets status in Firestore.');
}

/** Checks the caller's Firebase ID token and that users/{uid}.role is "admin". */
async function requireAdmin(req, res, next) {
  if (!adminSdk) return res.status(501).json({ error: 'Admin SDK not configured' });
  const header = req.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    const decoded = await adminSdk.auth.verifyIdToken(token);
    const snap = await adminSdk.db.doc(`users/${decoded.uid}`).get();
    if (!snap.exists || snap.data().role !== 'admin') return res.status(403).json({ error: 'Not an admin' });
    req.adminUid = decoded.uid;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

app.get('/api/status', (req, res) => {
  res.json({ ok: true, adminSdk: !!adminSdk });
});

// Disable or enable a user: blocks login in Firebase Authentication and sets status in Firestore.
app.post('/api/users/:uid/disabled', requireAdmin, async (req, res) => {
  const { uid } = req.params;
  const disabled = !!req.body.disabled;
  if (uid === req.adminUid) return res.status(400).json({ error: 'You cannot disable your own account.' });
  try {
    await adminSdk.auth.updateUser(uid, { disabled });
    await adminSdk.db.doc(`users/${uid}`).update({
      status: disabled ? 'disabled' : 'active',
      statusUpdatedAt: adminSdk.FieldValue.serverTimestamp(),
    });
    res.json({ ok: true, uid, disabled });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- static pages ----------
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

app.listen(PORT, () => {
  console.log(`UtiliTrack admin running at http://localhost:${PORT}`);
});
