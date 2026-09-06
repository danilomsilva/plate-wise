import { Outlet } from 'react-router';

export function AuthLayout() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="mb-4 text-xl font-semibold text-slate-900">Platewise</h1>
        <Outlet />
      </div>
    </div>
  );
}
