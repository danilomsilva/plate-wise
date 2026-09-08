import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatKcal, roundKcal } from './format';

// docs/14-security-privacy.md hard rule 1 — calories are rounded to the nearest
// 50 in every user-facing figure. `roundKcal` is the single rounding helper the
// UI formats through.
describe('hard rule: calories rounded to 50', () => {
  it('rounds every value to a multiple of 50', () => {
    for (const n of [0, 24, 25, 74, 226, 1237, 2049, 2601.7]) {
      expect(roundKcal(n) % 50).toBe(0);
    }
  });

  it('formats through the same rounding', () => {
    expect(formatKcal(2601.7)).toBe(roundKcal(2601.7).toLocaleString('en-IE'));
  });
});

// docs/14-security-privacy.md hard rule 5 — the Gemini and USDA keys stay
// server-side. Nothing in the web bundle may reference them.
describe('hard rule: API keys never reach the client', () => {
  const forbidden = [/GEMINI_API_KEY/, /USDA_FDC_API_KEY/, /GEMINI[_A-Z]*KEY/, /USDA[_A-Z]*KEY/];

  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const p = join(dir, e.name);
      if (e.isDirectory()) return walk(p);
      return /\.(ts|tsx)$/.test(e.name) ? [p] : [];
    });

  it('no source file mentions a server-only key', () => {
    const srcRoot = join(__dirname, '..');
    const offenders = walk(srcRoot)
      .filter((p) => !p.endsWith('hard-rules.test.ts'))
      .filter((p) => {
        const text = readFileSync(p, 'utf8');
        return forbidden.some((re) => re.test(text));
      });
    expect(offenders).toEqual([]);
  });
});
