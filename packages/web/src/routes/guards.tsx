import { Navigate, Outlet } from 'react-router';
import { AppLoading } from '../components/AppLoading';
import { useSession } from '../session/session';

export function RequireAuth() {
  const { state } = useSession();
  if (state.status === 'loading') return <AppLoading />;
  if (state.status === 'anon') return <Navigate to="/welcome" replace />;
  return <Outlet />;
}

export function RequireOnboarded() {
  const { state } = useSession();
  if (state.status === 'loading') return <AppLoading />;
  if (state.status === 'authed' && !state.profile.onboarding_complete) {
    return <Navigate to="/onboarding" replace />;
  }
  return <Outlet />;
}

export function RedirectIfAuthed() {
  const { state } = useSession();
  if (state.status === 'loading') return <AppLoading />;
  if (state.status === 'authed') {
    return <Navigate to={state.profile.onboarding_complete ? '/' : '/onboarding'} replace />;
  }
  return <Outlet />;
}
