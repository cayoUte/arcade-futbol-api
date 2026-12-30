import { model } from 'mongoose';
import { MatchEventSchema } from './match-event.schema';

const MatchEventModel = model('MatchEventSpec', MatchEventSchema);

const VALID_GOAL = {
  match_id: 'match-1',
  t: 10,
  type: 'goal' as const,
  team: 'local' as const,
  x: 0.5,
  y: 0.25,
};

async function validationPaths(doc: InstanceType<typeof MatchEventModel>) {
  try {
    await doc.validate();
    return [];
  } catch (error) {
    const errors = (error as { errors?: Record<string, unknown> }).errors;
    return Object.keys(errors ?? {});
  }
}

describe('MatchEvent schema', () => {
  it('usa la coleccion match_events', () => {
    expect(MatchEventModel.collection.name).toBe('match_events');
  });

  it('declara el indice { match_id: 1, t: 1 }', () => {
    expect(MatchEventSchema.indexes()).toContainEqual([
      { match_id: 1, t: 1 },
      {},
    ]);
  });

  it('valida un evento goal con outcome nulo por defecto', async () => {
    const doc = new MatchEventModel(VALID_GOAL);

    await expect(doc.validate()).resolves.toBeUndefined();
    expect(doc.outcome).toBeNull();
    expect(doc.toObject()).toMatchObject({
      match_id: 'match-1',
      t: 10,
      type: 'goal',
      team: 'local',
      outcome: null,
    });
  });

  it('valida un evento shot con outcome', async () => {
    const doc = new MatchEventModel({
      ...VALID_GOAL,
      type: 'shot' as const,
      team: 'rival' as const,
      outcome: 'atajado' as const,
    });

    await expect(doc.validate()).resolves.toBeUndefined();
  });

  it.each([
    ['x mayor que 1', { x: 1.1 }, 'x'],
    ['y menor que 0', { y: -0.1 }, 'y'],
    ['t mayor que 120', { t: 121 }, 't'],
    ['type invalido', { type: 'foul' }, 'type'],
    ['team invalido', { team: 'visitante' }, 'team'],
    ['outcome invalido', { type: 'shot', outcome: 'poste' }, 'outcome'],
  ])('rechaza %s', async (_label, overrides, path) => {
    const doc = new MatchEventModel({ ...VALID_GOAL, ...overrides });

    expect(await validationPaths(doc)).toContain(path);
  });

  it('rechaza sin match_id', async () => {
    const doc = new MatchEventModel({ ...VALID_GOAL, match_id: undefined });

    expect(await validationPaths(doc)).toContain('match_id');
  });
});
