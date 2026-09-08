import { config } from '../config/index.js';
import type { SourceResult } from './types.js';

interface OffProduct {
  product_name?: unknown;
  code?: unknown;
  nova_group?: unknown;
  nutriments?: Record<string, unknown>;
}

function num(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : null;
}

function novaOf(v: unknown): number | null {
  const n = num(v);
  return n != null && n >= 1 && n <= 4 ? Math.round(n) : null;
}

/**
 * Open Food Facts search — first product only. Strong European / branded
 * coverage and carries NOVA directly. See docs/08-nutrition-resolution.md.
 */
export async function lookupOpenFoodFacts(query: string): Promise<SourceResult | null> {
  const url =
    `${config.resolution.OFF_BASE_URL}/api/v2/search` +
    `?search_terms=${encodeURIComponent(query)}` +
    `&fields=product_name,code,nova_group,nutriments&page_size=1`;

  const res = await fetch(url, {
    signal: AbortSignal.timeout(config.resolution.SOURCE_TIMEOUT_MS),
    headers: { 'user-agent': 'platewise/0.1 (nutrition resolution)' },
  });
  if (!res.ok) throw new Error(`Open Food Facts responded ${res.status}`);

  const body = (await res.json()) as { products?: OffProduct[] };
  const product = body.products?.[0];
  if (!product) return null;

  const n = product.nutriments ?? {};
  const kcal = num(n['energy-kcal_100g']);
  if (kcal == null) return null;

  return {
    name:
      typeof product.product_name === 'string' && product.product_name
        ? product.product_name
        : query,
    externalId: typeof product.code === 'string' ? product.code : null,
    kcalPer100g: kcal,
    proteinPer100g: num(n.proteins_100g) ?? 0,
    carbsPer100g: num(n.carbohydrates_100g) ?? 0,
    fatPer100g: num(n.fat_100g) ?? 0,
    novaGroup: novaOf(product.nova_group),
    foodGroup: null, // OFF has no clean mapping to our ten groups; use the hint
  };
}
