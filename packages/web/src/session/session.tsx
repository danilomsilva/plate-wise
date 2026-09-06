import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { HouseholdSummary, MeResponse, Profile } from '@platewise/shared';
import { ApiClientError } from '../lib/api';
import { getMe } from '../lib/profile';

type SessionState =
  | { status: 'loading' }
  | { status: 'anon' }
  | { status: 'authed'; profile: Profile; household: HouseholdSummary | null };

interface SessionValue {
  state: SessionState;
  refresh: () => Promise<void>;
  set: (me: MeResponse | null) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' });

  const set = useCallback((me: MeResponse | null) => {
    setState(
      me ? { status: 'authed', profile: me.profile, household: me.household } : { status: 'anon' },
    );
  }, []);

  const refresh = useCallback(async () => {
    try {
      set(await getMe());
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        set(null);
      } else {
        console.warn('[platewise] session refresh failed', err);
        set(null);
      }
    }
  }, [set]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <SessionContext.Provider value={{ state, refresh, set }}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within <SessionProvider>');
  return ctx;
}
