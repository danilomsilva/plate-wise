import { Outlet } from 'react-router';

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col bg-page text-ink">
      <header className="border-b border-hairline px-4 py-3 font-semibold">Platewise</header>
      <main className="flex-1 px-4 py-4">
        <Outlet />
      </main>
      <nav className="border-t border-hairline px-4 py-3" aria-label="Primary" />
    </div>
  );
}
