import { useCallback, useEffect, useState } from 'react';

export type UnitSystem = 'metric' | 'imperial';

const KEY = 'pw_units';

function read(): UnitSystem {
  try {
    return localStorage.getItem(KEY) === 'imperial' ? 'imperial' : 'metric';
  } catch {
    return 'metric';
  }
}

/** Per-viewer display preference; never sent to the API. */
export function useUnits() {
  const [units, setUnitsState] = useState<UnitSystem>(read);

  useEffect(() => {
    const sync = () => setUnitsState(read());
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const setUnits = useCallback((next: UnitSystem) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* ignore */
    }
    setUnitsState(next);
  }, []);

  return { units, setUnits };
}

export function formatHeight(cm: number, units: UnitSystem): string {
  if (units === 'metric') return `${cm} cm`;
  const totalInches = Math.round(cm / 2.54);
  return `${Math.floor(totalInches / 12)}′ ${totalInches % 12}″`;
}

export function formatWeight(kg: number, units: UnitSystem): string {
  if (units === 'metric') return `${kg} kg`;
  return `${Math.round(kg * 2.2046)} lb`;
}
