import type { MigrationInterface, QueryRunner } from 'typeorm';
import { ALL_PERMISSIONS } from '../../../shared/auth/permissions';

const ROLE_NAMES = ['player', 'admin'] as const;

const PERMISSION_DESCRIPTIONS: Record<string, string> = {
  'matches.play': 'Jugar partidas',
  'matches.void': 'Anular partidas',
  'reports.read': 'Consultar reportes',
  'audit.read': 'Consultar auditoria',
  'users.manage': 'Gestionar usuarios',
  'roles.assign': 'Asignar roles',
  'seasons.manage': 'Gestionar temporadas',
};

export class D1SeedRoles1798413672439 implements MigrationInterface {
  name = 'D1SeedRoles1798413672439';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const roles: Array<{ name: string; description: string }> = [
      { name: 'player', description: 'Jugador registrado' },
      { name: 'admin', description: 'Administrador de la plataforma' },
    ];

    for (const role of roles) {
      await queryRunner.query(
        `INSERT INTO "auth"."roles" ("name", "description") VALUES ($1, $2)
         ON CONFLICT ("name") DO NOTHING`,
        [role.name, role.description],
      );
    }

    for (const code of ALL_PERMISSIONS) {
      await queryRunner.query(
        `INSERT INTO "auth"."permissions" ("code", "description") VALUES ($1, $2)
         ON CONFLICT ("code") DO NOTHING`,
        [code, PERMISSION_DESCRIPTIONS[code] ?? null],
      );
    }

    await queryRunner.query(
      `INSERT INTO "auth"."role_permissions" ("role_id", "permission_id")
       SELECT r."id", p."id"
       FROM "auth"."roles" r
       CROSS JOIN "auth"."permissions" p
       WHERE r."name" = 'admin'
       ON CONFLICT ("role_id", "permission_id") DO NOTHING`,
    );

    await queryRunner.query(
      `INSERT INTO "auth"."role_permissions" ("role_id", "permission_id")
       SELECT r."id", p."id"
       FROM "auth"."roles" r
       JOIN "auth"."permissions" p ON p."code" = 'matches.play'
       WHERE r."name" = 'player'
       ON CONFLICT ("role_id", "permission_id") DO NOTHING`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const roleNames = [...ROLE_NAMES];
    const permissionCodes = [...ALL_PERMISSIONS];

    await queryRunner.query(
      `DELETE FROM "auth"."role_permissions"
       WHERE "role_id" IN (
         SELECT "id" FROM "auth"."roles" WHERE "name" = ANY($1::text[])
       )
       OR "permission_id" IN (
         SELECT "id" FROM "auth"."permissions" WHERE "code" = ANY($2::text[])
       )`,
      [roleNames, permissionCodes],
    );
    await queryRunner.query(
      `DELETE FROM "auth"."permissions" WHERE "code" = ANY($1::text[])`,
      [permissionCodes],
    );
    await queryRunner.query(
      `DELETE FROM "auth"."roles" WHERE "name" = ANY($1::text[])`,
      [roleNames],
    );
  }
}
