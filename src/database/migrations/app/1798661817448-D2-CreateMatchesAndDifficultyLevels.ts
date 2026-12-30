import { MigrationInterface, QueryRunner } from 'typeorm';

export class D2CreateMatchesAndDifficultyLevels1798661817448 implements MigrationInterface {
  name = 'D2CreateMatchesAndDifficultyLevels1798661817448';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "app"."difficulty_levels" ("id" SERIAL NOT NULL, "code" character varying(10) NOT NULL, "name" character varying(30) NOT NULL, "description" character varying(200), "sort_order" smallint NOT NULL, CONSTRAINT "UQ_22f53d113c4bb4e57c3df274068" UNIQUE ("code"), CONSTRAINT "PK_e383f3b9b3c7f3992e5b45338b7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "app"."match_status" AS ENUM('en_curso', 'terminado', 'anulado')`,
    );
    await queryRunner.query(
      `CREATE TABLE "app"."matches" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "team_id" uuid, "team_name" character varying(30) NOT NULL, "difficulty_id" integer NOT NULL, "season_id" uuid, "status" "app"."match_status" NOT NULL DEFAULT 'en_curso', "started_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "finished_at" TIMESTAMP WITH TIME ZONE, "duration_seconds" smallint, "goals_for" smallint, "goals_against" smallint, CONSTRAINT "CH_matches_terminado_has_result" CHECK ("status" <> 'terminado' OR ("finished_at" IS NOT NULL AND "duration_seconds" IS NOT NULL AND "goals_for" IS NOT NULL AND "goals_against" IS NOT NULL)), CONSTRAINT "PK_8a22c7b2e0828988d51256117f4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_matches_user_id_started_at" ON "app"."matches"  ("user_id", "started_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "app"."matches" ADD CONSTRAINT "FK_fbce309b662134bc43cd8cfd6d0" FOREIGN KEY ("difficulty_id") REFERENCES "app"."difficulty_levels"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "app"."matches" DROP CONSTRAINT "FK_fbce309b662134bc43cd8cfd6d0"`,
    );
    await queryRunner.query(
      `DROP INDEX "app"."IDX_matches_user_id_started_at"`,
    );
    await queryRunner.query(`DROP TABLE "app"."matches"`);
    await queryRunner.query(`DROP TYPE "app"."match_status"`);
    await queryRunner.query(`DROP TABLE "app"."difficulty_levels"`);
  }
}
