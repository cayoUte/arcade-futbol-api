import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataSource } from 'typeorm';
import { resolveSchema, revertMigration, runCli, runMigrations } from './cli';
import type { MigrationDataSource } from './cli';

class FakeDataSource implements MigrationDataSource {
  initialize = jest.fn(() => {
    this.events.push(`${this.name}:init`);
    return Promise.resolve(this as unknown as DataSource);
  });

  runMigrations = jest.fn(() => {
    this.events.push(`${this.name}:run`);
    return Promise.resolve([]);
  });

  undoLastMigration = jest.fn(() => {
    this.events.push(`${this.name}:undo`);
    return Promise.resolve();
  });

  destroy = jest.fn(() => {
    this.events.push(`${this.name}:destroy`);
    return Promise.resolve();
  });

  constructor(
    private readonly name: string,
    readonly events: string[] = [],
  ) {}
}

function createDataSources(events: string[] = []) {
  return {
    app: new FakeDataSource('app', events),
    auth: new FakeDataSource('auth', events),
  };
}

describe('CLI de migraciones', () => {
  it('resolveSchema acepta solo app o auth', () => {
    expect(resolveSchema('app')).toBe('app');
    expect(resolveSchema('auth')).toBe('auth');
    expect(() => resolveSchema(undefined)).toThrow(/app o auth/);
    expect(() => resolveSchema('otro')).toThrow(/app o auth/);
  });

  it('migration:run inicializa, ejecuta y destruye auth y app en orden', async () => {
    const events: string[] = [];
    const logs: string[] = [];
    const dataSources = createDataSources(events);

    await runMigrations({
      loadDataSources: () => dataSources,
      log: (message) => logs.push(message),
    });

    expect(events).toEqual([
      'auth:init',
      'auth:run',
      'auth:destroy',
      'app:init',
      'app:run',
      'app:destroy',
    ]);
    expect(logs).toEqual([
      '[db] auth migration:run: 0 migracion(es) aplicadas',
      '[db] app migration:run: 0 migracion(es) aplicadas',
    ]);
  });

  it('migration:run destruye auth aunque falle y continua con app', async () => {
    const events: string[] = [];
    const dataSources = createDataSources(events);
    dataSources.auth.runMigrations.mockImplementationOnce(() => {
      events.push('auth:run');
      return Promise.reject(new Error('fallo auth'));
    });

    await expect(
      runMigrations({
        loadDataSources: () => dataSources,
        log: () => undefined,
      }),
    ).rejects.toThrow(/fallo auth/);

    expect(events).toEqual([
      'auth:init',
      'auth:run',
      'auth:destroy',
      'app:init',
      'app:run',
      'app:destroy',
    ]);
  });

  it('migration:revert falla con mensaje claro si falta el esquema y no carga DataSources', async () => {
    const loadDataSources = jest.fn(() => createDataSources());

    await expect(
      revertMigration(undefined, { loadDataSources }),
    ).rejects.toThrow(
      /migration:revert requiere un esquema explicito: app o auth/,
    );
    expect(loadDataSources).not.toHaveBeenCalled();
  });

  it('migration:revert revierte solo el esquema indicado y destruye la conexion', async () => {
    const events: string[] = [];
    const logs: string[] = [];
    const dataSources = createDataSources(events);

    await revertMigration('app', {
      loadDataSources: () => dataSources,
      log: (message) => logs.push(message),
    });

    expect(events).toEqual(['app:init', 'app:undo', 'app:destroy']);
    expect(dataSources.auth.initialize).not.toHaveBeenCalled();
    expect(logs).toEqual(['[db] app migration:revert: migracion revertida']);
  });

  it('migration:revert destruye la conexion aunque falle undoLastMigration', async () => {
    const events: string[] = [];
    const dataSources = createDataSources(events);
    dataSources.auth.undoLastMigration.mockImplementationOnce(() => {
      events.push('auth:undo');
      return Promise.reject(new Error('undo fallo'));
    });

    await expect(
      revertMigration('auth', { loadDataSources: () => dataSources }),
    ).rejects.toThrow('undo fallo');

    expect(events).toEqual(['auth:init', 'auth:undo', 'auth:destroy']);
  });

  it('runCli rechaza migration:generate generico con error', async () => {
    const loadDataSources = jest.fn(() => createDataSources());

    await expect(
      runCli(['migration:generate'], { loadDataSources }),
    ).rejects.toThrow(/migration:generate:app/);
    expect(loadDataSources).not.toHaveBeenCalled();
  });

  it('runCli rechaza migration:revert sin esquema', async () => {
    await expect(runCli(['migration:revert'])).rejects.toThrow(
      /esquema explicito: app o auth/,
    );
  });

  it('runCli rechaza comandos desconocidos', async () => {
    await expect(runCli(['comando:raro'])).rejects.toThrow(
      /Comandos disponibles/,
    );
  });

  it('expone scripts de TypeORM CLI y revert por esquema', () => {
    const rawPackageJson: unknown = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'),
    );
    const { scripts = {} } = rawPackageJson as {
      scripts?: Record<string, string>;
    };

    expect(scripts['migration:generate:app']).toBe(
      'typeorm-ts-node-commonjs migration:generate -d src/database/data-source-app.ts',
    );
    expect(scripts['migration:generate:auth']).toBe(
      'typeorm-ts-node-commonjs migration:generate -d src/database/data-source-auth.ts',
    );
    expect(scripts['migration:revert:app']).toBe(
      'ts-node src/database/cli.ts migration:revert app',
    );
    expect(scripts['migration:revert:auth']).toBe(
      'ts-node src/database/cli.ts migration:revert auth',
    );
  });
});
