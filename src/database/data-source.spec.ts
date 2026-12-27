import { DataSource } from 'typeorm';

interface InspectableOptions {
  name?: string;
  schema?: string;
  url?: string;
  entities?: string[];
  migrations?: string[];
  synchronize?: boolean;
  migrationsRun?: boolean;
}

function getDataSourceInstances(moduleName: string): DataSource[] {
  const moduleExports = jest.requireActual<Record<string, unknown>>(moduleName);

  return Object.values(moduleExports).filter(
    (value): value is DataSource => value instanceof DataSource,
  );
}

describe('DataSources de generacion', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalAuthDatabaseUrl = process.env.DATABASE_URL_AUTH;

  beforeAll(() => {
    process.env.DATABASE_URL =
      'postgres://app_user:app_user@localhost:5432/arcade_futbol_test';
    process.env.DATABASE_URL_AUTH =
      'postgres://auth_user:auth_user@localhost:5432/arcade_futbol_test';
  });

  afterAll(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }

    if (originalAuthDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL_AUTH;
    } else {
      process.env.DATABASE_URL_AUTH = originalAuthDatabaseUrl;
    }
  });

  it('data-source-app exporta una unica instancia DataSource del esquema app', () => {
    const instances = getDataSourceInstances('./data-source-app');

    expect(instances).toHaveLength(1);
    const options = instances[0].options as unknown as InspectableOptions;
    expect(options.schema).toBe('app');
    expect(options.url).toBe(process.env.DATABASE_URL);
    expect(options.synchronize).toBe(false);
    expect(options.migrationsRun).toBe(false);
    expect(options.migrations).toEqual([
      expect.stringContaining('/migrations/app/'),
    ]);
    expect(options.entities).toEqual(
      expect.arrayContaining([expect.stringContaining('*.entity.{ts,js}')]),
    );
    expect(
      options.entities?.some((pattern) => pattern.includes('/auth/')),
    ).toBe(false);
  });

  it('data-source-auth exporta una unica instancia DataSource del esquema auth', () => {
    const instances = getDataSourceInstances('./data-source-auth');

    expect(instances).toHaveLength(1);
    const options = instances[0].options as unknown as InspectableOptions;
    expect(options.schema).toBe('auth');
    expect(options.url).toBe(process.env.DATABASE_URL_AUTH);
    expect(options.synchronize).toBe(false);
    expect(options.migrationsRun).toBe(false);
    expect(options.migrations).toEqual([
      expect.stringContaining('/migrations/auth/'),
    ]);
    expect(options.entities).toEqual(
      expect.arrayContaining([
        expect.stringContaining('/auth/**/*.entity.{ts,js}'),
      ]),
    );
  });
});
