// The user's W / A choice, shared by every screen. Kept in memory only:
// it lasts while the app is open and resets to watts on the next launch.

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { formatPower, type PowerUnit } from './units';

interface PowerUnitState {
  unit: PowerUnit;
  setUnit: (unit: PowerUnit) => void;
}

const PowerUnitContext = createContext<PowerUnitState | null>(null);

export function PowerUnitProvider({ children }: { children: ReactNode }) {
  const [unit, setUnit] = useState<PowerUnit>('W');
  const value = useMemo(() => ({ unit, setUnit }), [unit]);
  return <PowerUnitContext.Provider value={value}>{children}</PowerUnitContext.Provider>;
}

export function usePowerUnit(): PowerUnitState {
  const state = useContext(PowerUnitContext);
  if (!state) throw new Error('usePowerUnit must be used inside <PowerUnitProvider>');
  return state;
}

/** Formats watts in the unit the user picked. */
export function usePowerFormat(): (watts: number) => string {
  const { unit } = usePowerUnit();
  return (watts: number) => formatPower(watts, unit);
}
