import { getMetadataArgsStorage } from 'typeorm';
import { ACHIEVEMENT_CODES, Achievement } from './achievement.entity';

describe('Achievement entity metadata', () => {
  const storage = getMetadataArgsStorage();
  const columns = storage.columns.filter(
    (column) => column.target === Achievement,
  );
  const byProperty = (propertyName: string) =>
    columns.find((column) => column.propertyName === propertyName);

  it('genera id entero y deja code unico', () => {
    const generations = storage.generations.filter(
      (generation) => generation.target === Achievement,
    );

    expect(generations[0]?.strategy).toBe('increment');
    expect(generations[0]?.propertyName).toBe('id');
    expect(byProperty('code')?.options.unique).toBe(true);
    expect(byProperty('code')?.options.length).toBe(30);
  });

  it('respeta los largos de name y description', () => {
    expect(byProperty('name')?.options.length).toBe(60);
    expect(byProperty('description')?.options.length).toBe(200);
  });

  it('expone los 5 codigos del catalogo', () => {
    expect(ACHIEVEMENT_CODES).toEqual([
      'first_goal',
      'first_win',
      'clean_sheet',
      'hard_win',
      'ten_matches',
    ]);
  });
});
