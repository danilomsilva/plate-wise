import { buildApp } from './app.js';
import { assertDbReady, pool } from './db/index.js';
import { initSentry } from './lib/sentry.js';

initSentry();

const app = buildApp();

app.addHook('onClose', async () => {
  await pool.end();
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

try {
  await assertDbReady();
  app.log.info('database ready');
} catch (err) {
  app.log.error({ err }, 'database not reachable or not migrated — run "npm run db:migrate"');
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);

try {
  await app.listen({ port, host: '0.0.0.0' });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
