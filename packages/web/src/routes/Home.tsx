import { useHealth } from '../hooks/useHealth';

export function Home() {
  const health = useHealth();
  const label = health.status === 'ready' ? health.data.status : health.status;
  return <p className="text-2xl font-bold text-emerald-600">API health: {label}</p>;
}
