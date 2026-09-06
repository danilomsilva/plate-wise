import { Outlet } from 'react-router';

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col bg-white text-slate-900">
      <header className="border-b border-slate-200 px-4 py-3 font-semibold">Platewise</header>
      <main className="flex-1 px-4 py-4">
        <Outlet />
      </main>
      <nav className="border-t border-slate-200 px-4 py-3" aria-label="Primary" />
    </div>
  );
}
