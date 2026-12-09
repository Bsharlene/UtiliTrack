/** Turns Firebase Auth error codes into friendly messages. */
export function authMessage(e) {
  const map = {
    'auth/invalid-email': 'That email address is not valid.',
    'auth/user-not-found': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong email or password.',
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/email-already-in-use': 'An account with this email already exists. Try logging in.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/user-disabled': 'This account has been disabled. Please contact the administrator.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
    'auth/network-request-failed': 'No internet connection. Please try again.',
  };
  return map[e?.code] || e?.message || 'Something went wrong. Please try again.';
}
