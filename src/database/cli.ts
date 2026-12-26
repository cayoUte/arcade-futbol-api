import { createRequire } from 'node:module';
import { DataSource } from 'typeorm';

export type SchemaName = 'app' | 'auth';
export type LogFn = (message: string) => void;

export type MigrationDataSource = Pick<
  DataSource,
  'initialize' | 'runMigrations' | 'undoLastMigration' | 'destroy'
>;

export interface CliDataSources {
  app: MigrationDataSource;
  auth: MigrationDataSource;
}

export interface CliDependencies {
  loadDataSources?: () => CliDataSources;
  log?: LogFn;
}

const defaultLog: LogFn = (message) => console.log(message);
const MIGRATION_ORDER: readonly SchemaName[] = ['auth', 'app'];

function extractDataSource(
  moduleExports: unknown,
  exportName: string,
  schema: SchemaName,
): MigrationDataSource {
  if (typeof moduleExports !== 'object' || moduleExports === null) {
    throw new Error(
      `[db] No se pudo cargar el DataSource del esquema ${schema}`,
    );
  }

  const candidate: unknown = (moduleExports as Record<string, unknown>)[
    exportName
  ];
  if (!(candidate instanceof DataSource)) {
    throw new Error(
      `[db] El modulo del esquema ${schema} debe exportar una instancia DataSource (${exportName})`,
    );
  }

  return candidate;
}

function loadDataSources(): CliDataSources {
  const requireFromHere = createRequire(__filename);
  const appModule = requireFromHere('./data-source-app') as unknown;
  const authModule = requireFromHere('./data-source-auth') as unknown;

  return {
    app: extractDataSource(appModule, 'AppDataSource', 'app'),
    auth: extractDataSource(authModule, 'AuthDataSource', 'auth'),
  };
}

export function resolveSchema(value: string | undefined): SchemaName {
  if (value === 'app' || value === 'auth') {
    return value;
  }

  throw new Error(
    '[db] migration:revert requiere un esquema explicito: app o auth. Usa "npm run migration:revert:app" o "npm run migration:revert:auth".',
  );
}

async function runSchemaMigrations(
  schema: SchemaName,
  dataSource: MigrationDataSource,
  log: LogFn,
): Promise<void> {
  await dataSource.initialize();
  try {
    const migrations = await dataSource.runMigrations();
    log(
      `[db] ${schema} migration:run: ${migrations.length} migracion(es) aplicadas`,
    );
  } finally {
    await dataSource.destroy();
  }
}

export async function runMigrations(
  dependencies: CliDependencies = {},
): Promise<void> {
  const loadDataSourcesFn = dependencies.loadDataSources ?? loadDataSources;
  const log = dependencies.log ?? defaultLog;
  const dataSources = loadDataSourcesFn();
  const errors: string[] = [];

  for (const schema of MIGRATION_ORDER) {
    try {
      await runSchemaMigrations(schema, dataSources[schema], log);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${schema}: ${message}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`[db] migration:run fallo (${errors.join('; ')})`);
  }
}

export async function revertMigration(
  schemaArg: string | undefined,
  dependencies: CliDependencies = {},
): Promise<void> {
  const schema = resolveSchema(schemaArg);
  const loadDataSourcesFn = dependencies.loadDataSources ?? loadDataSources;
  const log = dependencies.log ?? defaultLog;
  const dataSource = loadDataSourcesFn()[schema];

  await dataSource.initialize();
  try {
    await dataSource.undoLastMigration();
    log(`[db] ${schema} migration:revert: migracion revertida`);
  } finally {
    await dataSource.destroy();
  }
}

export async function runCli(
  args: string[] = process.argv.slice(2),
  dependencies: CliDependencies = {},
): Promise<void> {
  const command = args[0] ?? '';
  const log = dependencies.log ?? defaultLog;

  switch (command) {
    case 'migration:run':
      await runMigrations(dependencies);
      return;
    case 'migration:revert':
      await revertMigration(args[1], dependencies);
      return;
    case 'migration:generate':
      throw new Error(
        '[db] migration:generate requiere un esquema explicito. Usa "npm run migration:generate:app -- src/database/migrations/app/NombreMigracion" o "npm run migration:generate:auth -- src/database/migrations/auth/NombreMigracion".',
      );
    case 'seed':
      log('[db] seed: pendiente (issue D5-10)');
      return;
    default:
      throw new Error(
        '[db] Comandos disponibles: migration:run, migration:revert <app|auth>, seed. Para generar migraciones usa migration:generate:app o migration:generate:auth.',
      );
  }
}

async function main(): Promise<void> {
  await runCli(process.argv.slice(2));
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[db] Error:', message);
    process.exitCode = 1;
  });
}
