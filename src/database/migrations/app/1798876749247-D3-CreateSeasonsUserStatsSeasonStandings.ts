import { MigrationInterface, QueryRunner } from 'typeorm';

export class D3CreateSeasonsUserStatsSeasonStandings1798876749247 implements MigrationInterface {
  name = 'D3CreateSeasonsUserStatsSeasonStandings1798876749247';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "app"."season_status" AS ENUM('draft', 'active', 'closed')`,
    );
    await queryRunner.query(
      `CREATE TABLE "app"."seasons" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(60) NOT NULL, "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL, "ends_at" TIMESTAMP WITH TIME ZONE NOT NULL, "status" "app"."season_status" NOT NULL DEFAULT 'draft', CONSTRAINT "CH_seasons_ends_after_starts" CHECK ("ends_at" > "starts_at"), CONSTRAINT "PK_cb8ed53b5fe109dcd4a4449ec9d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_seasons_active" ON "app"."seasons"  ("status") WHERE "status" = 'active'`,
    );
    await queryRunner.query(
      `CREATE TABLE "app"."season_standings" ("season_id" uuid NOT NULL, "user_id" uuid NOT NULL, "difficulty_id" integer NOT NULL, "played" integer NOT NULL DEFAULT '0', "points" integer NOT NULL DEFAULT '0', "goal_diff" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_a1b0b28ba78b86d00d2f3b39161" PRIMARY KEY ("season_id", "user_id", "difficulty_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_season_standings_ranking" ON "app"."season_standings"  ("season_id", "difficulty_id", "points" DESC, "goal_diff" DESC) `,
    );
    await queryRunner.query(
      `CREATE TABLE "app"."user_stats" ("user_id" uuid NOT NULL, "matches_played" integer NOT NULL DEFAULT '0', "wins" integer NOT NULL DEFAULT '0', "draws" integer NOT NULL DEFAULT '0', "losses" integer NOT NULL DEFAULT '0', "goals_for" integer NOT NULL DEFAULT '0', "goals_against" integer NOT NULL DEFAULT '0', CONSTRAINT "CH_user_stats_non_negative" CHECK ("matches_played" >= 0 AND "wins" >= 0 AND "draws" >= 0 AND "losses" >= 0 AND "goals_for" >= 0 AND "goals_against" >= 0), CONSTRAINT "PK_0e0da843088caf61925ded4434e" PRIMARY KEY ("user_id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "app"."season_standings" ADD CONSTRAINT "FK_d4609ca0f3daf2aca92687a85e3" FOREIGN KEY ("season_id") REFERENCES "app"."seasons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "app"."season_standings" DROP CONSTRAINT "FK_d4609ca0f3daf2aca92687a85e3"`,
    );
    await queryRunner.query(`DROP TABLE "app"."user_stats"`);
    await queryRunner.query(`DROP INDEX "app"."idx_season_standings_ranking"`);
    await queryRunner.query(`DROP TABLE "app"."season_standings"`);
    await queryRunner.query(`DROP INDEX "app"."uq_seasons_active"`);
    await queryRunner.query(`DROP TABLE "app"."seasons"`);
    await queryRunner.query(`DROP TYPE "app"."season_status"`);
  }
}
