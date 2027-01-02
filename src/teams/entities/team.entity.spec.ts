import { getMetadataArgsStorage } from 'typeorm';
import { Team } from './team.entity';

describe('Team entity metadata', () => {
  const storage = getMetadataArgsStorage();
  const columns = storage.columns.filter((column) => column.target === Team);
  const byProperty = (propertyName: string) =>
    columns.find((column) => column.propertyName === propertyName);
  const checks = storage.filterChecks(Team);

  const generations = storage.generations.filter(
    (generation) => generation.target === Team,
  );

  it('genera id uuid y deja user_id unico sin generar', () => {
    expect(generations[0]?.strategy).toBe('uuid');
    expect(generations[0]?.propertyName).toBe('id');
    expect(byProperty('userId')?.options.type).toBe('uuid');
    expect(byProperty('userId')?.options.unique).toBe(true);
    expect(byProperty('userId')?.options.generated).toBeUndefined();
  });

  it('respeta los largos del esquema', () => {
    expect(byProperty('name')?.options.length).toBe(30);
    expect(byProperty('shortCode')?.options.length).toBe(4);
    expect(byProperty('color')?.options.length).toBe(7);
  });

  it('declara los CHECK de nombre, sigla y color', () => {
    const expressions = checks.map((check) => check.expression).join(' ');

    expect(checks).toHaveLength(3);
    expect(expressions).toContain('char_length("name") >= 2');
    expect(expressions).toContain('"short_code" ~ \'^[A-Z]{2,4}$\'');
    expect(expressions).toContain('"color" ~ \'^#[0-9A-Fa-f]{6}$\'');
  });
});
