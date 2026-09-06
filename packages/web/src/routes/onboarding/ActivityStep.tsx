import type { ActivityLevel } from '@platewise/shared';
import { StepHeading } from '../../components/StepHeading';

export const ACTIVITY_LEVELS = [
  { level: 'sedentary', label: 'Sedentary', short: 'Sedentary', desc: 'Little or no exercise' },
  {
    level: 'light',
    label: 'Lightly active',
    short: 'Light',
    desc: 'Light exercise 1–3 days a week',
  },
  {
    level: 'moderate',
    label: 'Moderately active',
    short: 'Moderate',
    desc: 'Exercise or a physical job 3–5 days a week',
  },
  { level: 'active', label: 'Active', short: 'Active', desc: 'Hard exercise 6–7 days a week' },
  {
    level: 'very_active',
    label: 'Very active',
    short: 'Very active',
    desc: 'Hard daily exercise or a physical job',
  },
] as const satisfies readonly {
  level: ActivityLevel;
  label: string;
  short: string;
  desc: string;
}[];

const THUMB =
  '[&::-webkit-slider-thumb]:h-[18px] [&::-webkit-slider-thumb]:w-[18px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-page [&::-webkit-slider-thumb]:bg-accent [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgba(46,43,38,0.3)] [&::-moz-range-thumb]:h-[18px] [&::-moz-range-thumb]:w-[18px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-page [&::-moz-range-thumb]:bg-accent [&::-moz-range-thumb]:shadow-[0_1px_4px_rgba(46,43,38,0.3)]';

interface ActivityStepProps {
  index: number;
  onChange: (i: number) => void;
  timezone: string;
}

export function ActivityStep({ index, onChange, timezone }: ActivityStepProps) {
  const current = ACTIVITY_LEVELS[index] ?? ACTIVITY_LEVELS[2];
  const pct = (index / (ACTIVITY_LEVELS.length - 1)) * 100;

  return (
    <>
      <StepHeading
        title="How active is your day, generally?"
        reason="Sets how much energy your body burns beyond the basics. Pick what your typical week actually looks like."
      />

      <div className="mt-8">
        <p className="text-center text-[22px] font-semibold text-ink">{current.label}</p>
        <p className="mt-2 text-center text-[14px] leading-[1.4] text-ink-quiet text-pretty">
          {current.desc}
        </p>
      </div>

      <div className="mt-5 px-1">
        <input
          type="range"
          min={0}
          max={ACTIVITY_LEVELS.length - 1}
          step={1}
          value={index}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Activity level"
          aria-valuetext={current.label}
          className={`h-1.5 w-full cursor-pointer appearance-none rounded-[3px] bg-transparent ${THUMB}`}
          style={{
            background: `linear-gradient(to right, var(--color-accent) 0 ${pct}%, var(--color-hairline-soft) ${pct}% 100%)`,
          }}
        />
        <div className="mt-2 flex justify-between text-[11px] text-ink-faint">
          {ACTIVITY_LEVELS.map((l) => (
            <span key={l.level}>{l.short}</span>
          ))}
        </div>
      </div>

      <div className="mt-9 flex items-center justify-between border-t border-hairline-soft pt-5">
        <div>
          <p className="text-[13px] text-ink-quiet">Timezone</p>
          <p className="mt-0.5 text-[12px] text-ink-muted">Detected from your device</p>
        </div>
        <p className="font-mono text-[15px] text-ink">{timezone}</p>
      </div>
    </>
  );
}
