import fp from 'fastify-plugin';
import type { ResolvedItem } from '@platewise/shared';
import type { ExtractedItem } from '../llm/types.js';
import { findFoodByNormalised, saveFood } from '../nutrition/foods-repo.js';
import { lookupOpenFoodFacts } from '../nutrition/off.js';
import { resolveItem, type ResolveDeps } from '../nutrition/resolve.js';
import type { NutritionSource } from '../nutrition/types.js';
import { lookupUsda } from '../nutrition/usda.js';

export interface NutritionOptions {
  /** Stub the external sources in tests; default to the real HTTP clients. */
  off?: NutritionSource;
  usda?: NutritionSource;
}

declare module 'fastify' {
  interface FastifyInstance {
    nutrition: { resolveItem: (item: ExtractedItem) => Promise<ResolvedItem> };
  }
}

/** Composes the resolution ladder over the cache, OFF/USDA, and `app.llm`. */
export const nutritionPlugin = fp(
  (app, opts: NutritionOptions, done) => {
    const deps: ResolveDeps = {
      findFood: findFoodByNormalised,
      saveFood,
      off: opts.off ?? lookupOpenFoodFacts,
      usda: opts.usda ?? lookupUsda,
      estimateMacros: (name) => app.llm.estimateMacros(name),
    };
    app.decorate('nutrition', { resolveItem: (item) => resolveItem(item, deps) });
    done();
  },
  { name: 'nutrition', dependencies: ['llm'] },
);
