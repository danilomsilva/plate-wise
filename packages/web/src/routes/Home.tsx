import type { Health } from '@platewise/shared';

const health: Health = { status: 'ok' };

export function Home() {
  return <p className="text-2xl font-bold text-emerald-600">Home — {health.status}</p>;
}
