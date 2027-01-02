import { getMetadataArgsStorage } from 'typeorm';
import { SeasonStanding } from './season-standing.entity';

describe('SeasonStanding entity metadata', () => {
  const storage = getMetadataArgsStorage();
  const columns = storage.columns.filter(
    (column) => column.target === SeasonStanding,
  );
  const primaryProperties = columns
    .filter((column) => column.options.primary)
    .map((column) => column.propertyName);
  const indexes = storage.filterIndices(SeasonStanding);

  it('usa la PK compuesta (season_id, user_id, difficulty_id)', () => {
    expect(primaryProperties).toEqual(['seasonId', 'userId', 'difficultyId']);
  });

  it('pone default 0 en played, points y goal_diff', () => {
    for (const property of ['played', 'points', 'goalDiff']) {
      const column = columns.find(
        (candidate) => candidate.propertyName === property,
      );

      expect(column?.options.default).toBe(0);
      expect(column?.options.type).toBe('int');
    }
  });

  it('declara el indice de ranking con points y goal_diff DESC', () => {
    expect(indexes).toHaveLength(1);
    expect(indexes[0]?.name).toBe('idx_season_standings_ranking');

    const fields = indexes[0]?.columns;
    const order =
      typeof fields === 'function'
        ? fields()
        : Object.fromEntries((fields ?? []).map((field) => [field, 1]));

    expect(order).toEqual({
      seasonId: 1,
      difficultyId: 1,
      points: -1,
      goalDiff: -1,
    });
  });
});
