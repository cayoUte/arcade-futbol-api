import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// Codigos del catalogo (semilla D4-SeedAchievements). Las reglas de
// evaluacion viven en dev4-perfil-logros.md y las implementa el Agente B/C.
export const ACHIEVEMENT_CODES = [
  'first_goal',
  'first_win',
  'clean_sheet',
  'hard_win',
  'ten_matches',
] as const;
export type AchievementCode = (typeof ACHIEVEMENT_CODES)[number];

@Entity({ schema: 'app', name: 'achievements' })
export class Achievement {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 30, unique: true })
  code!: AchievementCode;

  @Column({ type: 'varchar', length: 60 })
  name!: string;

  @Column({ type: 'varchar', length: 200 })
  description!: string;
}
