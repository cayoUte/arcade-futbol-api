import type { MigrationInterface, QueryRunner } from 'typeorm';
import type { AchievementCode } from '../../../achievements/entities/achievement.entity';

// Nombres y descripciones derivados de las reglas de
// docs/spec/dev4-perfil-logros.md; el esquema solo fija los codigos.
const ACHIEVEMENTS: Array<{
  code: AchievementCode;
  name: string;
  description: string;
}> = [
  {
    code: 'first_goal',
    name: 'Primer gol',
    description: 'Marca tu primer gol en una partida',
  },
  {
    code: 'first_win',
    name: 'Primera victoria',
    description: 'Gana tu primera partida',
  },
  {
    code: 'clean_sheet',
    name: 'Portería a cero',
    description: 'Termina una partida sin recibir goles',
  },
  {
    code: 'hard_win',
    name: 'Victoria difícil',
    description: 'Gana una partida en dificultad difícil',
  },
  {
    code: 'ten_matches',
    name: '10 partidas',
    description: 'Completa 10 partidas terminadas',
  },
];

export class D4SeedAchievements1798879976940 implements MigrationInterface {
  name = 'D4SeedAchievements1798879976940';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const achievement of ACHIEVEMENTS) {
      await queryRunner.query(
        `INSERT INTO "app"."achievements" ("code", "name", "description")
         VALUES ($1, $2, $3)
         ON CONFLICT ("code") DO NOTHING`,
        [achievement.code, achievement.name, achievement.description],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const codes = ACHIEVEMENTS.map((achievement) => achievement.code);

    await queryRunner.query(
      `DELETE FROM "app"."achievements" WHERE "code" = ANY($1::text[])`,
      [codes],
    );
  }
}
