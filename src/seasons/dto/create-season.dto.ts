import { Transform, Type } from 'class-transformer';
import { IsDate, IsString, Length } from 'class-validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateSeasonDto {
  @Transform(({ value }) => trimString(value))
  @IsString()
  @Length(1, 60)
  name!: string;

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  @Type(() => Date)
  @IsDate()
  endsAt!: Date;
}
