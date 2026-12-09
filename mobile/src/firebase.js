
// Firebase connection for the UtiliTrack mobile app.

import { initializeApp, getApps, getApp } from 'firebase/app';

import {
  initializeAuth,
  getAuth,
  getReactNativePersistence,
} from 'firebase/auth';

import { getFirestore } from 'firebase/firestore';

import AsyncStorage from '@react-native-async-storage/async-storage';

// Firebase project configuration
export const firebaseConfig = {
  apiKey: "AIzaSyAxuXt1lqguPYP24-ikHVFqmD6comhoSX4",
  authDomain: 'eldroid-c35c2.firebaseapp.com',
  projectId: 'eldroid-c35c2',
  storageBucket: 'eldroid-c35c2.firebasestorage.app',
  messagingSenderId: '236958774127',
  appId: '1:236958774127:web:1b5362638d4e6b9e9b6e9a',
};

// Check if Firebase is configured
export const isConfigured =
  Boolean(firebaseConfig.apiKey) &&
  !firebaseConfig.apiKey.includes('YOUR_') &&
  !firebaseConfig.apiKey.includes('PASTE_');
// Initialize Firebase only once
const app = getApps().length > 0
  ? getApp()
  : initializeApp(firebaseConfig);

// Initialize Firebase Authentication
let authInstance;

try {
  authInstance = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (error) {
  // Use existing Auth instance during Expo Fast Refresh
  authInstance = getAuth(app);
}

// Export Authentication and Firestore
export const auth = authInstance;
export const db = getFirestore(app);

export default app;
