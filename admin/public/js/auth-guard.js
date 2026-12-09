// Every admin page (except the login page) calls requireAdmin() first.
// Only signed-in users whose users/{uid} document has role "admin" may stay.
// It also keeps watching: if the admin logs out in another tab, the session
// expires, or the account loses its admin role, the page goes back to login.
import { auth, db, onAuthStateChanged, signOut, doc, getDoc, onSnapshot } from './firebase.js';

function backToLogin(reason) {
  const q = reason ? `?${reason}=1` : '';
  window.location.replace(`index.html${q}`);
}

const CACHE_KEY = 'utilitrack.admin';
function readCache(uid) {
  try {
    const c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
    return c && c.uid === uid && Date.now() - c.at < 30 * 60 * 1000 ? c.profile : null;
  } catch { return null; }
}
function writeCache(uid, profile) {
  try {
    // Firestore Timestamps become plain {seconds, nanoseconds}; util.toDate handles both.
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ uid, at: Date.now(), profile }));
  } catch { /* storage full or blocked: just skip the cache */ }
}
export function clearAdminCache() {
  try { sessionStorage.removeItem(CACHE_KEY); sessionStorage.removeItem('utilitrack.bell'); } catch { /* ignore */ }
}

export function requireAdmin() {
  return new Promise((resolve) => {
    let resolved = false;
    let stopProfile = null;

    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        // Signed out here, in another tab, or the session expired.
        clearAdminCache();
        if (stopProfile) stopProfile();
        backToLogin(resolved ? 'expired' : '');
        return;
      }
      if (resolved) return;
      try {
        // Speed-up: after the first check in this browser tab, reuse the saved admin
        // profile so moving between pages does not wait for an extra database read.
        // The live watch below still re-checks the role and signs out if it changed,
        // and the Firestore rules protect all data either way.
        const cached = readCache(user.uid);
        let profile = cached;
        if (!profile) {
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (!snap.exists() || snap.data().role !== 'admin' || snap.data().status === 'disabled') {
            clearAdminCache();
            await signOut(auth);
            backToLogin('denied');
            return;
          }
          profile = { id: snap.id, ...snap.data() };
          writeCache(user.uid, profile);
        }
        resolved = true;
        document.body.classList.remove('guarded');

        // If the role is removed or the account is disabled while the page is open, sign out.
        stopProfile = onSnapshot(doc(db, 'users', user.uid), async (s) => {
          const d = s.data();
          if (!s.exists() || d.role !== 'admin' || d.status === 'disabled') {
            clearAdminCache();
            await signOut(auth);
            backToLogin('denied');
          } else {
            writeCache(user.uid, { id: s.id, ...d });
          }
        }, () => {});

        resolve({ user, profile });
      } catch (err) {
        await signOut(auth);
        backToLogin('denied');
      }
    });

    // Checks the login token is still valid when you come back to the tab.
    document.addEventListener('visibilitychange', async () => {
      if (document.visibilityState !== 'visible' || !auth.currentUser) return;
      try {
        await auth.currentUser.getIdToken(true);
      } catch (e) {
        clearAdminCache();
        await signOut(auth).catch(() => {});
        backToLogin('expired');
      }
    });
  });
}