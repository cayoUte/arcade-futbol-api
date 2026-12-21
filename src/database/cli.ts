import { config as loadEnv } from 'dotenv';
import { AppDataSource, AuthDataSource } from './data-source';

loadEnv();

async function runMigrations(): Promise<void> {
  await AuthDataSource.initialize();
  try {
    const auth = await AuthDataSource.runMigrations();
    console.log(
      `[db] auth migration:run: ${auth.length} migracion(es) aplicadas`,
    );
  } finally {
    await AuthDataSource.destroy();
  }

  await AppDataSource.initialize();
  try {
    const app = await AppDataSource.runMigrations();
    console.log(
      `[db] app migration:run: ${app.length} migracion(es) aplicadas`,
    );
  } finally {
    await AppDataSource.destroy();
  }
}

async function revertMigration(): Promise<void> {
  await AppDataSource.initialize();
  try {
    await AppDataSource.undoLastMigration();
    console.log('[db] app migration:revert: migracion revertida');
  } finally {
    await AppDataSource.destroy();
  }
}

async function main(): Promise<void> {
  const command = process.argv[2] ?? '';

  switch (command) {
    case 'migration:run':
      await runMigrations();
      return;
    case 'migration:revert':
      await revertMigration();
      return;
    case 'migration:generate':
      console.log(
        '[db] migration:generate: usa `npx typeorm-ts-node-commonjs migration:generate <ruta> -d src/database/data-source.ts` (exporta AppDataSource/AuthDataSource; elige el schema).',
      );
      return;
    case 'seed':
      console.log('[db] seed: pendiente (issue D5-10)');
      return;
    default:
      console.log(
        '[db] Comandos disponibles: migration:generate, migration:run, migration:revert, seed',
      );
      process.exitCode = 1;
  }
}

void main().catch((error: unknown) => {
  console.error('[db] Error:', error);
  process.exit(1);
});
