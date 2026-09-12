import { KCAL_ROUNDING } from '@platewise/shared';

export const roundKcal = (n: number) => Math.round(n / KCAL_ROUNDING) * KCAL_ROUNDING;

export const round5 = (n: number) => Math.round(n / 5) * 5;

export const formatKcal = (n: number) => roundKcal(n).toLocaleString('en-IE');

export const formatDob = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatTime = (d: Date) =>
  d.toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit', hour12: false });

/** "Today" / "Yesterday" / "Monday, 5 September" for a YYYY-MM-DD key. */
export const formatDayLabel = (dateKey: string) => {
  const d = new Date(`${dateKey}T00:00:00`);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long' });
};
