import type { ResultadoPartidoDto } from '../contracts/match-result.contract';

export interface MatchClosedContext {
  matchId: string;
  userId: string;
  seasonId: string | null;
  difficultyId: number;
  goalsFor: number;
  goalsAgainst: number;
  result: ResultadoPartidoDto;
}
