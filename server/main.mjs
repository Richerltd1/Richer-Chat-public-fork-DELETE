import { loadConfig } from './config.mjs';
import { createTokenVerifier } from './auth.mjs';
import { createPool, Repository } from './repository.mjs';
import { buildApp } from './app.mjs';

let app, repository;
try {
  const config = loadConfig();
  repository = config.databaseUrl ? new Repository(createPool(config)) : null;
  const verifyToken = config.configured ? createTokenVerifier(config) : null;
  if (config.mode === 'production' && !(await repository.ready())) throw new Error('Database runtime role or schema is not ready');
  app = await buildApp({ config, repository, verifyToken });
  await app.listen({ host: config.host, port: config.port });
  process.stdout.write(`Richer API listening on ${config.host}:${config.port}. Live delivery is disabled.\n`);
  if (!config.configured) process.stdout.write('Setup required: protected APIs reject requests until identity and database are configured.\n');
  let shuttingDown = false;
  for (const signal of ['SIGINT','SIGTERM']) process.on(signal, async () => {
    if (shuttingDown) return; shuttingDown = true;
    await app.close(); if (repository) await repository.close(); process.exit(0);
  });
} catch {
  process.stderr.write('Service did not start. Check configuration, database role and migrations locally. No secrets are logged.\n');
  try { await app?.close(); await repository?.close(); } catch {}
  process.exitCode = 1;
}
