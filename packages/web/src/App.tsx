import { Navigate, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { Home } from './routes/Home';
import { OnboardingPlaceholder } from './routes/OnboardingPlaceholder';
import { ResetPlaceholder } from './routes/ResetPlaceholder';
import { SignIn } from './routes/SignIn';
import { SignUp } from './routes/SignUp';
import { Welcome } from './routes/Welcome';

export default function App() {
  return (
    <Routes>
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/reset" element={<ResetPlaceholder />} />
      <Route path="/onboarding" element={<OnboardingPlaceholder />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
      </Route>
      <Route path="*" element={<Navigate to="/welcome" replace />} />
    </Routes>
  );
}
