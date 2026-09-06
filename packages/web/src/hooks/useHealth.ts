import { useEffect, useState } from 'react';
import type { Health } from '@platewise/shared';
import { apiClient } from '../lib/api';

export type HealthState =
  { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: Health };

export function useHealth(): HealthState {
  const [state, setState] = useState<HealthState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    apiClient<Health>('/health')
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', data });
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setState({ status: 'error', error: e instanceof Error ? e.message : 'request failed' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
