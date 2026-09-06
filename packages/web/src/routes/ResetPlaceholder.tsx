import { useNavigate } from 'react-router';
import { ScreenLayout } from '../components/ScreenLayout';

export function ResetPlaceholder() {
  const navigate = useNavigate();
  return (
    <ScreenLayout onBack={() => navigate('/signin')}>
      <h1 className="text-[26px] font-semibold tracking-[-0.015em] text-ink">
        Reset your password
      </h1>
      <p className="mt-3 text-[15px] leading-[1.5] text-ink-quiet">Coming in a later step.</p>
    </ScreenLayout>
  );
}
