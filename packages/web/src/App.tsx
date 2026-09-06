import type { Health } from '@platewise/shared';

const health: Health = { status: 'ok' };

export default function App() {
  return <h1>Platewise — {health.status}</h1>;
}
