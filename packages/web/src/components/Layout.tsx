import { CalendarDays, House, Settings, TrendingUp } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';

const NAV = [
  { to: '/', label: 'Home', Icon: House },
  { to: '/day', label: 'Day', Icon: CalendarDays },
  { to: '/trends', label: 'Trends', Icon: TrendingUp },
  { to: '/settings', label: 'Settings', Icon: Settings },
] as const;

export function Layout() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-page text-ink">
      <main className="flex-1 px-6 pt-6">
        <Outlet />
      </main>
      <nav
        className="flex justify-around border-t border-hairline-soft bg-raised py-2"
        aria-label="Primary"
      >
        {NAV.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-4 py-1 text-[11px] ${
                isActive ? 'text-accent' : 'text-ink-muted'
              }`
            }
          >
            <Icon size={22} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
