import { Button } from '../../components/Button';
import { ScreenLayout } from '../../components/ScreenLayout';
import { formatKcal } from '../../lib/format';

interface EstimateRevealProps {
  kcal: number;
  onContinue: () => void;
}

export function EstimateReveal({ kcal, onContinue }: EstimateRevealProps) {
  return (
    <ScreenLayout footer={<Button onClick={onContinue}>Continue</Button>}>
      <div className="flex flex-1 flex-col items-center pt-10 text-center">
        <p className="text-[14px] tracking-[0.02em] text-ink-quiet">Based on what you told us,</p>
        <p className="mt-16 text-[17px] text-ink-quiet">your body usually needs about</p>
        <p className="mt-14 font-mono text-[56px] font-semibold tracking-[-0.02em] text-ink">
          {formatKcal(kcal)}
        </p>
        <p className="mt-0.5 text-[17px] text-ink-quiet">kcal a day</p>
        <p className="mt-28 max-w-[300px] text-[14px] leading-[1.6] text-ink-muted text-pretty">
          This is a reference point, not a target — there&rsquo;s nothing here to hit. You can
          update your details any time in Settings.
        </p>
      </div>
    </ScreenLayout>
  );
}
