import { Link } from 'react-router';
import { useHealth } from '../hooks/useHealth';

export function Home() {
  const health = useHealth();
  const label = health.status === 'ready' ? health.data.status : health.status;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-2xl font-bold text-accent">API health: {label}</p>
      <Link to="/add" className="text-accent underline">
        Add entry
      </Link>
    </div>
  );
}
