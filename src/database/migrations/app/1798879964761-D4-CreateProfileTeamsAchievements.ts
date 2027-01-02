import { MigrationInterface, QueryRunner } from 'typeorm';

export class D4CreateProfileTeamsAchievements1798879964761 implements MigrationInterface {
  name = 'D4CreateProfileTeamsAchievements1798879964761';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "app"."achievements" ("id" SERIAL NOT NULL, "code" character varying(30) NOT NULL, "name" character varying(60) NOT NULL, "description" character varying(200) NOT NULL, CONSTRAINT "UQ_cd74882f69ff37d7330e89c63d5" UNIQUE ("code"), CONSTRAINT "PK_1bc19c37c6249f70186f318d71d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "app"."user_achievements" ("user_id" uuid NOT NULL, "achievement_id" integer NOT NULL, "match_id" uuid NOT NULL, "earned_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a103993b75768d942744e4b3b40" PRIMARY KEY ("user_id", "achievement_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_user_achievements_match_id" ON "app"."user_achievements"  ("match_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "app"."player_profiles" ("user_id" uuid NOT NULL, "display_name" character varying(30) NOT NULL DEFAULT 'Jugador', "avatar_code" character varying(3) NOT NULL DEFAULT 'a01', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CH_player_profiles_avatar_code" CHECK ("avatar_code" ~ '^a(0[1-9]|1[0-2])$'), CONSTRAINT "PK_03f7484ff0d724537b22f741fa3" PRIMARY KEY ("user_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "app"."teams" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "name" character varying(30) NOT NULL, "short_code" character varying(4) NOT NULL, "color" character varying(7) NOT NULL, CONSTRAINT "UQ_5dd7d34e6410bba0db7bcc1e045" UNIQUE ("user_id"), CONSTRAINT "CH_teams_color" CHECK ("color" ~ '^#[0-9A-Fa-f]{6}$'), CONSTRAINT "CH_teams_short_code" CHECK ("short_code" ~ '^[A-Z]{2,4}$'), CONSTRAINT "CH_teams_name_length" CHECK (char_length("name") >= 2 AND char_length("name") <= 30), CONSTRAINT "PK_7e5523774a38b08a6236d322403" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "app"."user_achievements" ADD CONSTRAINT "FK_36b4a912357ad1342b735d4d4c8" FOREIGN KEY ("achievement_id") REFERENCES "app"."achievements"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "app"."user_achievements" DROP CONSTRAINT "FK_36b4a912357ad1342b735d4d4c8"`,
    );
    await queryRunner.query(`DROP TABLE "app"."teams"`);
    await queryRunner.query(`DROP TABLE "app"."player_profiles"`);
    await queryRunner.query(
      `DROP INDEX "app"."IDX_user_achievements_match_id"`,
    );
    await queryRunner.query(`DROP TABLE "app"."user_achievements"`);
    await queryRunner.query(`DROP TABLE "app"."achievements"`);
  }
}
