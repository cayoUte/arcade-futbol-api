import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { PlayerProfile } from './entities/player-profile.entity';
import {
  DEFAULT_TEAM_COLOR,
  DEFAULT_TEAM_NAME,
  DEFAULT_TEAM_SHORT_CODE,
  ProvisioningService,
} from './provisioning.service';

// DataSource falso en memoria: emula ON CONFLICT DO NOTHING con Sets.
function createFakeDataSource() {
  const options = { fail: false, statsExists: true, delayMs: 0 };
  const state = {
    profiles: new Set<string>(),
    teams: new Set<string>(),
    stats: new Set<string>(),
    teamValues: [] as Array<Record<string, string>>,
    transactions: 0,
    statsInserts: 0,
  };

  const manager = {
    createQueryBuilder: () => {
      let target: unknown;
      let values: { userId: string } & Record<string, string> = {
        userId: '',
      };
      const builder = {
        insert: () => builder,
        into: (entity: unknown) => {
          target = entity;
          return builder;
        },
        values: (next: typeof values) => {
          values = next;
          return builder;
        },
        orIgnore: () => builder,
        execute: () => {
          if (options.fail) {
            return Promise.reject(new Error('db down'));
          }
          if (target === PlayerProfile) {
            state.profiles.add(values.userId);
          } else {
            state.teams.add(values.userId);
            state.teamValues.push(values);
          }
          return Promise.resolve();
        },
      };
      return builder;
    },
    query: (sql: string, params?: string[]) => {
      if (sql.includes('to_regclass')) {
        return Promise.resolve([
          { table_name: options.statsExists ? 'app.user_stats' : null },
        ]);
      }
      if (sql.includes('INSERT INTO app.user_stats')) {
        state.statsInserts += 1;
        state.stats.add(params?.[0] ?? '');
        return Promise.resolve([]);
      }
      return Promise.reject(new Error(`unexpected query: ${sql}`));
    },
  };

  const dataSource = {
    transaction: async (
      callback: (em: typeof manager) => Promise<void>,
    ): Promise<void> => {
      state.transactions += 1;
      if (options.delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      }
      return callback(manager);
    },
  };

  return { dataSource, options, state };
}

describe('ProvisioningService', () => {
  const userId = '11111111-1111-1111-1111-111111111111';

  async function createService() {
    const fake = createFakeDataSource();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ProvisioningService,
        { provide: getDataSourceToken('app'), useValue: fake.dataSource },
      ],
    }).compile();
    return { fake, service: moduleRef.get(ProvisioningService) };
  }

  it('crea perfil, equipo por defecto y user_stats una sola vez', async () => {
    const { fake, service } = await createService();

    await service.ensureUser(userId);
    await service.ensureUser(userId);

    expect(fake.state.transactions).toBe(1);
    expect([...fake.state.profiles]).toEqual([userId]);
    expect([...fake.state.teams]).toEqual([userId]);
    expect([...fake.state.stats]).toEqual([userId]);
    expect(service.isProvisioned(userId)).toBe(true);
  });

  it('usa los valores por defecto del equipo', async () => {
    const { fake, service } = await createService();

    await service.ensureUser(userId);

    expect(fake.state.teamValues[0]).toEqual({
      userId,
      name: DEFAULT_TEAM_NAME,
      shortCode: DEFAULT_TEAM_SHORT_CODE,
      color: DEFAULT_TEAM_COLOR,
    });
    expect(DEFAULT_TEAM_NAME).toBe('Mi equipo');
    expect(DEFAULT_TEAM_SHORT_CODE).toBe('EQU');
    expect(DEFAULT_TEAM_COLOR).toBe('#1E88E5');
  });

  it('dos accesos simultaneos no duplican datos', async () => {
    const { fake, service } = await createService();
    fake.options.delayMs = 20;

    await Promise.all([service.ensureUser(userId), service.ensureUser(userId)]);

    expect(fake.state.transactions).toBe(1);
    expect(fake.state.profiles.size).toBe(1);
    expect(fake.state.teams.size).toBe(1);
    expect(fake.state.stats.size).toBe(1);
  });

  it('un fallo no deja el id en cache y el reintento aprovisiona', async () => {
    const { fake, service } = await createService();
    fake.options.fail = true;

    await expect(service.ensureUser(userId)).rejects.toThrow('db down');
    expect(service.isProvisioned(userId)).toBe(false);

    fake.options.fail = false;
    await service.ensureUser(userId);

    expect(service.isProvisioned(userId)).toBe(true);
    expect([...fake.state.profiles]).toEqual([userId]);
  });

  it('sin tabla user_stats omite el paso y no marca al usuario', async () => {
    const { fake, service } = await createService();
    fake.options.statsExists = false;

    await service.ensureUser(userId);

    expect(fake.state.profiles.size).toBe(1);
    expect(fake.state.teams.size).toBe(1);
    expect(fake.state.statsInserts).toBe(0);
    expect(service.isProvisioned(userId)).toBe(false);

    // Al aparecer la tabla, el siguiente acceso completa el aprovisionado.
    fake.options.statsExists = true;
    await service.ensureUser(userId);

    expect(fake.state.transactions).toBe(2);
    expect([...fake.state.stats]).toEqual([userId]);
    expect(service.isProvisioned(userId)).toBe(true);
  });
});
