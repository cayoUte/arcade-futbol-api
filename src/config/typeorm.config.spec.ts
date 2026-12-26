import type { ConfigService } from '@nestjs/config';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Logger } from 'typeorm';
import { importClassesFromDirectories } from 'typeorm/util/DirectoryExportedClassesLoader';
import type { EnvironmentVariables } from './env.validation';
import {
  appEntityGlobs,
  appMigrationGlobs,
  authEntityGlobs,
  authMigrationGlobs,
  buildAppTypeOrmOptions,
  buildAuthTypeOrmOptions,
} from './typeorm.config';

interface InspectableOptions {
  name?: string;
  schema?: string;
  url?: string;
  entities?: string[];
  migrations?: string[];
  synchronize?: boolean;
  migrationsRun?: boolean;
}

const noopLogger: Logger = {
  logQuery: () => undefined,
  logQueryError: () => undefined,
  logQuerySlow: () => undefined,
  logSchemaBuild: () => undefined,
  logMigration: () => undefined,
  log: () => undefined,
};

function createConfig(
  values: Record<string, string | undefined>,
): ConfigService<EnvironmentVariables, true> {
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService<EnvironmentVariables, true>;
}

function writeFixture(root: string, relativePath: string, className: string) {
  const fullPath = join(root, relativePath);
  mkdirSync(join(fullPath, '..'), { recursive: true });
  writeFileSync(
    fullPath,
    `module.exports = { ${className}: class ${className} {} };\n`,
  );
}

describe('typeorm.config', () => {
  it('construye las opciones del esquema app aisladas de auth', () => {
    const config = createConfig({
      DATABASE_URL: 'postgres://app_user:app_user@localhost:5432/arcade_futbol',
      DATABASE_URL_AUTH:
        'postgres://auth_user:auth_user@localhost:5432/arcade_futbol',
    });

    const options = buildAppTypeOrmOptions(
      config,
    ) as unknown as InspectableOptions;

    expect(options.name).toBe('app');
    expect(options.schema).toBe('app');
    expect(options.url).toBe(
      'postgres://app_user:app_user@localhost:5432/arcade_futbol',
    );
    expect(options.synchronize).toBe(false);
    expect(options.migrationsRun).toBe(false);
    expect(options.entities).toEqual(appEntityGlobs());
    expect(options.migrations).toEqual(appMigrationGlobs());
    expect(options.migrations?.[0]).toContain('/migrations/app/');
  });

  it('construye las opciones del esquema auth con su propia URL', () => {
    const config = createConfig({
      DATABASE_URL: 'postgres://app_user:app_user@localhost:5432/arcade_futbol',
      DATABASE_URL_AUTH:
        'postgres://auth_user:auth_user@localhost:5432/arcade_futbol',
    });

    const options = buildAuthTypeOrmOptions(
      config,
    ) as unknown as InspectableOptions;

    expect(options.name).toBe('auth');
    expect(options.schema).toBe('auth');
    expect(options.url).toBe(
      'postgres://auth_user:auth_user@localhost:5432/arcade_futbol',
    );
    expect(options.synchronize).toBe(false);
    expect(options.migrationsRun).toBe(false);
    expect(options.entities).toEqual(authEntityGlobs());
    expect(options.migrations).toEqual(authMigrationGlobs());
    expect(options.migrations?.[0]).toContain('/migrations/auth/');
  });

  it('auth usa DATABASE_URL si falta DATABASE_URL_AUTH', () => {
    const config = createConfig({
      DATABASE_URL: 'postgres://app_user:app_user@localhost:5432/arcade_futbol',
    });

    const options = buildAuthTypeOrmOptions(
      config,
    ) as unknown as InspectableOptions;

    expect(options.url).toBe(
      'postgres://app_user:app_user@localhost:5432/arcade_futbol',
    );
  });

  it('las entidades de app excluyen src/auth y las de auth solo incluyen src/auth', async () => {
    const fixtureRoot = mkdtempSync(join(tmpdir(), 'typeorm-entities-'));
    try {
      writeFixture(
        fixtureRoot,
        'auth/entities/user.entity.js',
        'AuthUserEntity',
      );
      writeFixture(fixtureRoot, 'auth/session.entity.js', 'AuthSessionEntity');
      writeFixture(
        fixtureRoot,
        'matches/entities/match.entity.js',
        'MatchEntity',
      );
      writeFixture(
        fixtureRoot,
        'admin/entities/match-review.entity.js',
        'MatchReviewEntity',
      );
      writeFixture(
        fixtureRoot,
        'authentication/entities/key.entity.js',
        'AuthenticationKeyEntity',
      );
      writeFixture(fixtureRoot, 'root.entity.js', 'RootEntity');

      const appClasses = await importClassesFromDirectories(
        noopLogger,
        appEntityGlobs(fixtureRoot),
      );
      const appNames = appClasses.map((entityClass) => entityClass.name).sort();

      expect(appNames).toEqual([
        'AuthenticationKeyEntity',
        'MatchEntity',
        'MatchReviewEntity',
        'RootEntity',
      ]);
      expect(appNames).not.toContain('AuthUserEntity');
      expect(appNames).not.toContain('AuthSessionEntity');

      const authClasses = await importClassesFromDirectories(
        noopLogger,
        authEntityGlobs(fixtureRoot),
      );
      const authNames = authClasses
        .map((entityClass) => entityClass.name)
        .sort();

      expect(authNames).toEqual(['AuthSessionEntity', 'AuthUserEntity']);
    } finally {
      rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });
});
