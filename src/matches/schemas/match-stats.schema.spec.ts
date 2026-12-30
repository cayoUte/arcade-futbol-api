import { model } from 'mongoose';
import { MatchStatsSchema } from './match-stats.schema';

const MatchStatsModel = model('MatchStatsSpec', MatchStatsSchema);

async function validationPaths(doc: InstanceType<typeof MatchStatsModel>) {
  try {
    await doc.validate();
    return [];
  } catch (error) {
    const errors = (error as { errors?: Record<string, unknown> }).errors;
    return Object.keys(errors ?? {});
  }
}

describe('MatchStats schema', () => {
  it('usa la coleccion match_stats', () => {
    expect(MatchStatsModel.collection.name).toBe('match_stats');
  });

  it('declara match_id unico', () => {
    const indexes = MatchStatsSchema.indexes();
    expect(
      indexes.some(
        ([keys, options]) => keys.match_id === 1 && options.unique === true,
      ),
    ).toBe(true);
  });

  it('aplica valores por defecto 0 en local y rival', async () => {
    const doc = new MatchStatsModel({ match_id: 'match-1' });

    await expect(doc.validate()).resolves.toBeUndefined();
    expect(doc.local.shots).toBe(0);
    expect(doc.local.shots_on_target).toBe(0);
    expect(doc.rival.shots).toBe(0);
    expect(doc.rival.shots_on_target).toBe(0);
    expect(doc.toObject()).toMatchObject({
      match_id: 'match-1',
      local: { shots: 0, shots_on_target: 0 },
      rival: { shots: 0, shots_on_target: 0 },
    });
  });

  it('valida conteos explicitos', async () => {
    const doc = new MatchStatsModel({
      match_id: 'match-1',
      local: { shots: 5, shots_on_target: 2 },
      rival: { shots: 3, shots_on_target: 1 },
    });

    await expect(doc.validate()).resolves.toBeUndefined();
    expect(doc.rival.shots_on_target).toBe(1);
  });

  it('rechaza conteos negativos', async () => {
    const doc = new MatchStatsModel({
      match_id: 'match-1',
      local: { shots: -1 },
    });

    expect(await validationPaths(doc)).toContain('local.shots');
  });

  it('rechaza sin match_id', async () => {
    const doc = new MatchStatsModel({});

    expect(await validationPaths(doc)).toContain('match_id');
  });
});
