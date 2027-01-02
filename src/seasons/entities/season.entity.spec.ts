import { getMetadataArgsStorage } from 'typeorm';
import { Season, SEASON_STATUSES } from './season.entity';

describe('Season entity metadata', () => {
  const storage = getMetadataArgsStorage();
  const indexes = storage.filterIndices(Season);
  const checks = storage.filterChecks(Season);
  const statusColumn = storage.columns.find(
    (column) => column.target === Season && column.propertyName === 'status',
  );

  it('define los estados draft/active/closed', () => {
    expect([...SEASON_STATUSES]).toEqual(['draft', 'active', 'closed']);
    expect(statusColumn?.options.default).toBe('draft');
    expect(statusColumn?.options.enumName).toBe('season_status');
  });

  it('declara el indice unico parcial de una sola temporada activa', () => {
    expect(indexes).toHaveLength(1);
    expect(indexes[0]?.name).toBe('uq_seasons_active');
    expect(indexes[0]?.columns).toEqual(['status']);
    expect(indexes[0]?.unique).toBe(true);
    expect(indexes[0]?.where).toContain(`'active'`);
  });

  it('exige ends_at posterior a starts_at', () => {
    expect(checks).toHaveLength(1);
    expect(checks[0]?.expression).toBe('"ends_at" > "starts_at"');
  });
});
