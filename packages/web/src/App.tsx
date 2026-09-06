import { Navigate, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { OfflineBanner } from './components/OfflineBanner';
import { AddEntry } from './routes/AddEntry';
import { Breakdown } from './routes/Breakdown';
import { Confirm } from './routes/Confirm';
import { DayView } from './routes/DayView';
import { Home } from './routes/Home';
import { Trends } from './routes/Trends';
import { Onboarding } from './routes/Onboarding';
import { RedirectIfAuthed, RequireAuth, RequireOnboarded } from './routes/guards';
import { ResetConfirm } from './routes/ResetConfirm';
import { ResetRequest } from './routes/ResetRequest';
import { Settings } from './routes/Settings';
import { SignIn } from './routes/SignIn';
import { SignUp } from './routes/SignUp';
import { Welcome } from './routes/Welcome';

export default function App() {
  return (
    <>
      <OfflineBanner />
      <Routes>
        <Route element={<RedirectIfAuthed />}>
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
        </Route>

        {/* Reachable signed-out (from the link) or signed-in (from Settings). */}
        <Route path="/reset" element={<ResetRequest />} />
        <Route path="/reset/confirm" element={<ResetConfirm />} />

        <Route element={<RequireAuth />}>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route element={<RequireOnboarded />}>
            <Route path="/add" element={<AddEntry />} />
            <Route path="/confirm" element={<Confirm />} />
            <Route path="/breakdown" element={<Breakdown />} />
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/day" element={<DayView />} />
              <Route path="/trends" element={<Trends />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/welcome" replace />} />
      </Routes>
    </>
  );
}
