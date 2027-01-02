import { getMetadataArgsStorage } from 'typeorm';
import { UserAchievement } from './user-achievement.entity';

describe('UserAchievement entity metadata', () => {
  const storage = getMetadataArgsStorage();
  const columns = storage.columns.filter(
    (column) => column.target === UserAchievement,
  );
  const primaryProperties = columns
    .filter((column) => column.options.primary)
    .map((column) => column.propertyName);
  const indexes = storage.filterIndices(UserAchievement);

  it('usa la PK compuesta (user_id, achievement_id)', () => {
    expect(primaryProperties).toEqual(['userId', 'achievementId']);
  });

  it('guarda match_id uuid sin FK y earned_at con default now()', () => {
    const matchId = columns.find((column) => column.propertyName === 'matchId');
    const earnedAt = columns.find(
      (column) => column.propertyName === 'earnedAt',
    );

    expect(matchId?.options.type).toBe('uuid');
    expect(earnedAt?.options.type).toBe('timestamptz');
    expect(String(earnedAt?.options.default)).toContain('now()');
  });

  it('declara el indice sobre match_id', () => {
    expect(indexes).toHaveLength(1);
    expect(indexes[0]?.name).toBe('IDX_user_achievements_match_id');
    expect(indexes[0]?.columns).toEqual(['matchId']);
  });
});
