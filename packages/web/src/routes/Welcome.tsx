import { useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { ScreenLayout } from '../components/ScreenLayout';

export function Welcome() {
  const navigate = useNavigate();
  return (
    <ScreenLayout
      footer={
        <div className="flex flex-col gap-3">
          <Button onClick={() => navigate('/signup')}>Create account</Button>
          <button
            type="button"
            onClick={() => navigate('/signin')}
            className="flex h-6 items-center justify-center text-[15px] text-ink-quiet"
          >
            I already have an account
          </button>
        </div>
      }
    >
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <p className="text-[15px] tracking-[0.02em] text-ink-muted">Platewise</p>
        <p className="mt-[18px] text-[22px] font-semibold leading-[1.4] text-ink text-pretty">
          A daily read on how you&rsquo;re eating &mdash; not a diet plan.
        </p>
      </div>
    </ScreenLayout>
  );
}
