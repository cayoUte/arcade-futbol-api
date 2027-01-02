import { getMetadataArgsStorage } from 'typeorm';
import { UserStats } from './user-stats.entity';

describe('UserStats entity metadata', () => {
  const storage = getMetadataArgsStorage();
  const columns = storage.columns.filter(
    (column) => column.target === UserStats,
  );
  const byProperty = (propertyName: string) =>
    columns.find((column) => column.propertyName === propertyName);
  const checks = storage.filterChecks(UserStats);

  it('usa user_id como PK sin generar', () => {
    const userId = byProperty('userId');

    expect(userId?.options.primary).toBe(true);
    expect(userId?.options.type).toBe('uuid');
    expect(userId?.options.name).toBe('user_id');
    expect(userId?.options.generated).toBeUndefined();
  });

  it('pone default 0 en todas las columnas numericas', () => {
    for (const property of [
      'matchesPlayed',
      'wins',
      'draws',
      'losses',
      'goalsFor',
      'goalsAgainst',
    ]) {
      expect(byProperty(property)?.options.default).toBe(0);
      expect(byProperty(property)?.options.type).toBe('int');
    }
  });

  it('declara el CHECK de contadores no negativos', () => {
    expect(checks).toHaveLength(1);
    expect(checks[0]?.expression).toContain('"matches_played" >= 0');
    expect(checks[0]?.expression).toContain('"goals_against" >= 0');
  });
});
