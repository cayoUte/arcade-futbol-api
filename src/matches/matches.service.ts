import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import type { DataSource, Repository } from 'typeorm';
import type { Dificultad } from '../shared/contracts/match-result.contract';
import { TEAM_LOOKUP } from '../shared/interfaces/injection-tokens';
import type { ITeamLookup } from '../shared/interfaces/team-lookup.interface';
import { DifficultyLevel } from './entities/difficulty-level.entity';
import { Match } from './entities/match.entity';

export interface StartMatchResult {
  partidaId: string;
}

@Injectable()
export class MatchesService {
  constructor(
    @InjectRepository(DifficultyLevel, 'app')
    private readonly difficultyRepository: Repository<DifficultyLevel>,
    @InjectRepository(Match, 'app')
    private readonly matchRepository: Repository<Match>,
    @Inject(TEAM_LOOKUP)
    private readonly teamLookup: ITeamLookup,
    @InjectDataSource('app')
    private readonly dataSource: DataSource,
  ) {}

  async start(
    userId: string,
    dificultad: Dificultad,
  ): Promise<StartMatchResult> {
    const difficulty = await this.difficultyRepository.findOne({
      where: { code: dificultad },
    });
    if (!difficulty) {
      throw new BadRequestException('Dificultad no encontrada');
    }

    const team = await this.teamLookup.getTeamName(userId);
    const seasonId = await this.findActiveSeasonId();

    const match = this.matchRepository.create({
      userId,
      teamId: team.teamId,
      teamName: team.name,
      difficultyId: difficulty.id,
      seasonId,
      status: 'en_curso',
    });
    const saved = await this.matchRepository.save(match);

    return { partidaId: saved.id };
  }

  // shared no expone una interfaz para consultar la temporada activa y la
  // tabla es de Dev 3: se lee con SQL de solo lectura sin importar su entidad.
  // Si la tabla todavia no existe, la partida queda sin temporada.
  private async findActiveSeasonId(): Promise<string | null> {
    const tables = await this.dataSource.query<
      Array<{ tableName: string | null }>
    >(`SELECT to_regclass('app.seasons') AS "tableName"`);
    if (!tables[0]?.tableName) {
      return null;
    }

    const seasons = await this.dataSource.query<Array<{ id: unknown }>>(
      `SELECT "id" FROM "app"."seasons" WHERE "status" = 'active' LIMIT 1`,
    );
    const seasonId = seasons[0]?.id;
    return typeof seasonId === 'string' ? seasonId : null;
  }
}
