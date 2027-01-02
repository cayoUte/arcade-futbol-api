import { PartialType, PickType } from '@nestjs/mapped-types';
import { IsIn, IsOptional } from 'class-validator';
import { SEASON_STATUSES } from '../entities/season.entity';
import type { SeasonStatus } from '../entities/season.entity';
import { CreateSeasonDto } from './create-season.dto';

export class UpdateSeasonDto extends PartialType(CreateSeasonDto) {
  @IsOptional()
  @IsIn(SEASON_STATUSES)
  status?: SeasonStatus;
}

// El cambio de estado viaja dentro del mismo PATCH; este tipo derivado
// separa la parte de estado para validar la transicion en el servicio.
export class ChangeSeasonStatusDto extends PickType(UpdateSeasonDto, [
  'status',
]) {}
