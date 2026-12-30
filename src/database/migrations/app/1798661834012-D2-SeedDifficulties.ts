import type { MigrationInterface, QueryRunner } from 'typeorm';
import type { Dificultad } from '../../../shared/contracts/match-result.contract';

const DIFFICULTIES: Array<{
  code: Dificultad;
  name: string;
  description: string;
  sortOrder: number;
}> = [
  {
    code: 'facil',
    name: 'Fácil',
    description: 'Dificultad baja',
    sortOrder: 1,
  },
  {
    code: 'normal',
    name: 'Normal',
    description: 'Dificultad media',
    sortOrder: 2,
  },
  {
    code: 'dificil',
    name: 'Difícil',
    description: 'Dificultad alta',
    sortOrder: 3,
  },
];

export class D2SeedDifficulties1798661834012 implements MigrationInterface {
  name = 'D2SeedDifficulties1798661834012';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const difficulty of DIFFICULTIES) {
      await queryRunner.query(
        `INSERT INTO "app"."difficulty_levels" ("code", "name", "description", "sort_order")
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ("code") DO NOTHING`,
        [
          difficulty.code,
          difficulty.name,
          difficulty.description,
          difficulty.sortOrder,
        ],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const codes = DIFFICULTIES.map((difficulty) => difficulty.code);

    await queryRunner.query(
      `DELETE FROM "app"."difficulty_levels" WHERE "code" = ANY($1::text[])`,
      [codes],
    );
  }
}
