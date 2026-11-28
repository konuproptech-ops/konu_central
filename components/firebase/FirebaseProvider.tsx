"use client";

import React, { Component, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import {
  auth,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from "@/lib/firebase/client";
import {
  fetchDbStorageCounts,
  syncAllDashboardDataToFirebase,
  type DbCollectionCounts,
  type FullDbSyncResult,
} from "@/lib/firebase/fullSync";

interface FirebaseAuthContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  dbSyncing: boolean;
  dbCounts: DbCollectionCounts | null;
  lastDbSyncAt: string | null;
  dbSyncError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  syncAllToDatabase: () => Promise<FullDbSyncResult | null>;
  refreshDbCounts: () => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue>({
  user: null,
  authReady: false,
  signingIn: false,
  authError: null,
  dbSyncing: false,
  dbCounts: null,
  lastDbSyncAt: null,
  dbSyncError: null,
  signInWithGoogle: async () => {},
  signOutUser: async () => {},
  syncAllToDatabase: async () => null,
  refreshDbCounts: async () => {},
});

export function useFirebaseAuth() {
  return useContext(FirebaseAuthContext);
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class FirebaseErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-surface-subtle p-6">
          <div className="max-w-md w-full bg-surface border border-surface-border rounded-xl p-6 text-center space-y-3 shadow-card">
            <h2 className="text-base font-semibold text-text-primary">Something went wrong</h2>
            <p className="text-xs text-text-secondary">
              Please reload the page or sign in again in Security settings.
            </p>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="px-4 py-2 rounded-lg bg-brand text-white text-xs font-medium hover:bg-brand-mid transition-colors"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

async function syncUserProfile(user: User) {
  if (!user.emailVerified || !user.email) return;
  const userPath = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);
  const displayName = (user.displayName || user.email.split("@")[0] || "KONU User").slice(0, 120);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: user.email,
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export default function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [dbSyncing, setDbSyncing] = useState(false);
  const [dbCounts, setDbCounts] = useState<DbCollectionCounts | null>(null);
  const [lastDbSyncAt, setLastDbSyncAt] = useState<string | null>(null);
  const [dbSyncError, setDbSyncError] = useState<string | null>(null);
  const syncedUidRef = useRef<string | null>(null);

  const runFullSync = useCallback(async (activeUser: User): Promise<FullDbSyncResult | null> => {
    if (!activeUser.emailVerified) return null;
    setDbSyncing(true);
    setDbSyncError(null);
    try {
      const result = await syncAllDashboardDataToFirebase(activeUser);
      setDbCounts(result.counts);
      if (result.ok) {
        setLastDbSyncAt(result.syncedAt);
      } else if (result.error) {
        setDbSyncError(result.error);
      }
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Database sync failed";
      setDbSyncError(msg);
      return null;
    } finally {
      setDbSyncing(false);
    }
  }, []);

  const refreshDbCounts = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    const counts = await fetchDbStorageCounts(user);
    setDbCounts(counts);
  }, [user]);

  useEffect(() => {
    void testFirestoreConnection();

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        try {
          await syncUserProfile(nextUser);
          if (syncedUidRef.current !== nextUser.uid) {
            syncedUidRef.current = nextUser.uid;
            await runFullSync(nextUser);
          } else {
            const counts = await fetchDbStorageCounts(nextUser);
            setDbCounts(counts);
          }
        } catch {
          // Handled via structured error logger
        }
      } else {
        syncedUidRef.current = null;
        setDbCounts(null);
        setLastDbSyncAt(null);
      }
    });

    return () => unsub();
  }, [runFullSync]);

  const signInWithGoogle = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Sign-in cancelled";
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    syncedUidRef.current = null;
    setDbCounts(null);
    setLastDbSyncAt(null);
    await signOut(auth);
  };

  const syncAllToDatabase = async () => {
    if (!user) return null;
    return runFullSync(user);
  };

  return (
    <FirebaseErrorBoundary>
      <FirebaseAuthContext.Provider
        value={{
          user,
          authReady,
          signingIn,
          authError,
          dbSyncing,
          dbCounts,
          lastDbSyncAt,
          dbSyncError,
          signInWithGoogle,
          signOutUser,
          syncAllToDatabase,
          refreshDbCounts,
        }}
      >
        {children}
      </FirebaseAuthContext.Provider>
    </FirebaseErrorBoundary>
  );
}
