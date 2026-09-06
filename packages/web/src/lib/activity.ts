import type { ActivityLevel } from '@platewise/shared';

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

export function activityLabel(level: ActivityLevel): string {
  return ACTIVITY_LEVELS.find((l) => l.level === level)?.label ?? level;
}
