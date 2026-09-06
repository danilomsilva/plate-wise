export const roundKcal = (n: number) => Math.round(n / 50) * 50;

export const round5 = (n: number) => Math.round(n / 5) * 5;

export const formatKcal = (n: number) => roundKcal(n).toLocaleString('en-IE');

export const formatDob = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatTime = (d: Date) =>
  d.toLocaleTimeString('en-IE', { hour: '2-digit', minute: '2-digit', hour12: false });
