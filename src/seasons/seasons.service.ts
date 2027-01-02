import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import type { DataSource, EntityManager, Repository } from 'typeorm';
import type { PaginatedResponse } from '../shared/contracts/paginated-response';
import type { PaginationQueryDto } from '../shared/dto/pagination-query.dto';
import type { CreateSeasonDto } from './dto/create-season.dto';
import type { ChangeSeasonStatusDto } from './dto/update-season.dto';
import type { UpdateSeasonDto } from './dto/update-season.dto';
import { Season } from './entities/season.entity';
import type { SeasonStatus } from './entities/season.entity';

const ALLOWED_TRANSITIONS: Readonly<
  Partial<Record<SeasonStatus, SeasonStatus>>
> = {
  draft: 'active',
  active: 'closed',
};

function isActiveSeasonUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const candidate = error as {
    code?: unknown;
    constraint?: unknown;
    message?: unknown;
    driverError?: { code?: unknown; constraint?: unknown };
  };
  const code = candidate.code ?? candidate.driverError?.code;
  const constraint = candidate.constraint ?? candidate.driverError?.constraint;
  const message =
    typeof candidate.message === 'string' ? candidate.message : '';

  return (
    code === '23505' &&
    (constraint === 'uq_seasons_active' ||
      message.includes('uq_seasons_active'))
  );
}

@Injectable()
export class SeasonsService {
  constructor(
    @InjectRepository(Season, 'app')
    private readonly seasonRepository: Repository<Season>,
    @InjectDataSource('app')
    private readonly dataSource: DataSource,
  ) {}

  async list(query: PaginationQueryDto): Promise<PaginatedResponse<Season>> {
    const { page, limit } = query;
    const [items, total] = await this.seasonRepository.findAndCount({
      order: { startsAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { items, total, page, limit };
  }

  async create(dto: CreateSeasonDto): Promise<Season> {
    this.assertEndsAfterStarts(dto.startsAt, dto.endsAt);

    const season = this.seasonRepository.create({
      name: dto.name,
      startsAt: dto.startsAt,
      endsAt: dto.endsAt,
      status: 'draft',
    });

    return this.seasonRepository.save(season);
  }

  async update(id: string, dto: UpdateSeasonDto): Promise<Season> {
    return this.dataSource.transaction(async (em) => {
      const season = await em.findOne(Season, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!season) {
        throw new NotFoundException('Temporada no encontrada');
      }

      const startsAt = dto.startsAt ?? season.startsAt;
      const endsAt = dto.endsAt ?? season.endsAt;
      this.assertEndsAfterStarts(startsAt, endsAt);

      if (dto.name !== undefined) {
        season.name = dto.name;
      }
      season.startsAt = startsAt;
      season.endsAt = endsAt;

      const statusChange: ChangeSeasonStatusDto = { status: dto.status };
      if (
        statusChange.status !== undefined &&
        statusChange.status !== season.status
      ) {
        await this.changeStatus(em, season, statusChange.status);
      }

      try {
        return await em.save(Season, season);
      } catch (error) {
        // Dos activaciones simultaneas: la segunda choca con el indice
        // unico parcial aunque la comprobacion previa no viera a la otra.
        if (isActiveSeasonUniqueViolation(error)) {
          throw new ConflictException('Ya existe una temporada activa');
        }
        throw error;
      }
    });
  }

  private async changeStatus(
    em: EntityManager,
    season: Season,
    target: SeasonStatus,
  ): Promise<void> {
    if (ALLOWED_TRANSITIONS[season.status] !== target) {
      throw new ConflictException(
        `Transicion invalida: ${season.status} -> ${target}`,
      );
    }

    if (target === 'active') {
      const active = await em.findOne(Season, {
        where: { status: 'active' },
      });
      if (active && active.id !== season.id) {
        throw new ConflictException('Ya existe una temporada activa');
      }
    }

    season.status = target;
  }

  private assertEndsAfterStarts(startsAt: Date, endsAt: Date): void {
    if (!(endsAt.getTime() > startsAt.getTime())) {
      throw new BadRequestException('endsAt debe ser posterior a startsAt');
    }
  }
}
