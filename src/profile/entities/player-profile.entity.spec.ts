import { getMetadataArgsStorage } from 'typeorm';
import { PlayerProfile } from './player-profile.entity';

describe('PlayerProfile entity metadata', () => {
  const storage = getMetadataArgsStorage();
  const columns = storage.columns.filter(
    (column) => column.target === PlayerProfile,
  );
  const byProperty = (propertyName: string) =>
    columns.find((column) => column.propertyName === propertyName);
  const checks = storage.filterChecks(PlayerProfile);

  it('usa user_id como PK sin generar', () => {
    const userId = byProperty('userId');

    expect(userId?.options.primary).toBe(true);
    expect(userId?.options.type).toBe('uuid');
    expect(userId?.options.name).toBe('user_id');
    expect(userId?.options.generated).toBeUndefined();
  });

  it('pone los defaults del esquema: Jugador, a01 y now()', () => {
    expect(byProperty('displayName')?.options.default).toBe('Jugador');
    expect(byProperty('displayName')?.options.length).toBe(30);
    expect(byProperty('avatarCode')?.options.default).toBe('a01');
    expect(byProperty('avatarCode')?.options.length).toBe(3);
    expect(byProperty('updatedAt')?.options.type).toBe('timestamptz');
    expect(String(byProperty('updatedAt')?.options.default)).toContain('now()');
  });

  it('declara el CHECK de avatar a01 a a12', () => {
    expect(checks).toHaveLength(1);
    expect(checks[0]?.expression).toContain('"avatar_code"');
  });
});
