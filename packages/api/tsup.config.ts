import { defineConfig } from 'tsup';

// tsc is typecheck-only (the `@platewise/shared` path alias resolves to source
// outside this package's rootDir, which tsc's emitter rejects). esbuild handles
// the alias and strips the type-only shared imports, so the build carries no
// reference to `@platewise/shared` at runtime.
export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  target: 'node24',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
});
