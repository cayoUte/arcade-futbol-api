import { IsIn } from 'class-validator';
import type { Dificultad } from '../../shared/contracts/match-result.contract';

export const DIFICULTADES: readonly Dificultad[] = [
  'facil',
  'normal',
  'dificil',
];

export class StartMatchDto {
  @IsIn(DIFICULTADES)
  dificultad!: Dificultad;
}
