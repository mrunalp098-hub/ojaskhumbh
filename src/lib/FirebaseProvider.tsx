import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AppRole, type Profile } from '../types/database';
import { getOwnProfile, getUserRole } from './auth';
import { auth } from './firebase';

export interface FirebaseAuthContextValue {
  user: User | null;
  profile: Profile | null;
  role: AppRole;
  authReady: boolean;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue>({
  user: null,
  profile: null,
  role: AppRole.USER,
  authReady: false,
});

/**
 * Silent auth-readiness gate for future forms and admin pages.
 * Does not render any visible UI or affect existing layout.
 */
export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<AppRole>(AppRole.USER);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return;
      setUser(nextUser);

      if (!nextUser) {
        setProfile(null);
        setRole(AppRole.USER);
        setAuthReady(true);
        return;
      }

      void Promise.allSettled([
        getOwnProfile(nextUser.uid),
        getUserRole(nextUser.uid),
      ]).then(([profileResult, roleResult]) => {
        if (!active) return;
        setProfile(profileResult.status === 'fulfilled' ? profileResult.value : null);
        setRole(roleResult.status === 'fulfilled' ? roleResult.value : AppRole.USER);
        setAuthReady(true);
      });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <FirebaseAuthContext.Provider value={{ user, profile, role, authReady }}>
      {children}
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth(): FirebaseAuthContextValue {
  return useContext(FirebaseAuthContext);
}
