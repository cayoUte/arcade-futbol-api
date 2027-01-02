import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { Team } from '../teams/entities/team.entity';
import { PlayerProfile } from './entities/player-profile.entity';

// Valores por defecto del primer acceso (supuesto pendiente de confirmar
// por el equipo; ver docs/issues/d4/dev4.md, Agente B).
export const DEFAULT_TEAM_NAME = 'Mi equipo';
export const DEFAULT_TEAM_SHORT_CODE = 'EQU';
export const DEFAULT_TEAM_COLOR = '#1E88E5';

@Injectable()
export class ProvisioningService {
  // Ids ya aprovisionados en este proceso. Solo se anade un id despues de
  // confirmar la transaccion (y de que user_stats exista).
  private readonly provisioned = new Set<string>();
  // Peticiones simultaneas del mismo usuario comparten la misma promesa.
  private readonly inFlight = new Map<string, Promise<void>>();

  constructor(
    @InjectDataSource('app')
    private readonly dataSource: DataSource,
  ) {}

  isProvisioned(userId: string): boolean {
    return this.provisioned.has(userId);
  }

  async ensureUser(userId: string): Promise<void> {
    if (this.provisioned.has(userId)) {
      return;
    }

    const pending = this.inFlight.get(userId);
    if (pending) {
      return pending;
    }

    const task = this.provision(userId).finally(() => {
      this.inFlight.delete(userId);
    });
    this.inFlight.set(userId, task);
    return task;
  }

  private async provision(userId: string): Promise<void> {
    let statsTableExists = false;

    await this.dataSource.transaction(async (em) => {
      await em
        .createQueryBuilder()
        .insert()
        .into(PlayerProfile)
        .values({ userId })
        .orIgnore()
        .execute();

      await em
        .createQueryBuilder()
        .insert()
        .into(Team)
        .values({
          userId,
          name: DEFAULT_TEAM_NAME,
          shortCode: DEFAULT_TEAM_SHORT_CODE,
          color: DEFAULT_TEAM_COLOR,
        })
        .orIgnore()
        .execute();

      // user_stats es de Dev 3: SQL parametrizado, sin importar su entidad.
      // Si la tabla aun no existe se omite el paso (sin marcar aprovisionado).
      const rows = await em.query<Array<{ table_name: string | null }>>(
        `SELECT to_regclass($1) AS "table_name"`,
        ['app.user_stats'],
      );
      statsTableExists = rows[0]?.table_name != null;

      if (statsTableExists) {
        await em.query(
          `INSERT INTO app.user_stats (user_id) VALUES ($1) ON CONFLICT DO NOTHING`,
          [userId],
        );
      }
    });

    if (statsTableExists) {
      this.provisioned.add(userId);
    }
  }
}
