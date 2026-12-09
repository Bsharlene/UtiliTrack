import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import { watchProfile, logOut } from '../data/api';

const AuthContext = createContext({ user: null, profile: null, initializing: true });

/** Keeps the Firebase user and their users/{uid} profile in sync for the whole app. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [profileError, setProfileError] = useState(null);

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setUser(u);
    if (!u) {
      setProfile(null);
      setInitializing(false);
    }
  }), []);

  useEffect(() => {
    if (!user) return undefined;
    return watchProfile(
      user.uid,
      (p) => {
        setProfileError(null);
        setProfile(p);
        setInitializing(false);
        // Signed-in session of an account the admin just disabled.
        if (p && p.status === 'disabled') logOut();
      },
      (err) => {
        setProfileError(err.message);
        setInitializing(false);
      },
    );
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, profile, initializing, profileError }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
