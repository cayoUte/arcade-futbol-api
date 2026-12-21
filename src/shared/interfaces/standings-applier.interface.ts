import type { EntityManager } from 'typeorm';
import type { MatchClosedContext } from './match-closed-context';

export interface IStandingsApplier {
  apply(ctx: MatchClosedContext, em: EntityManager): Promise<void>;
  revert(ctx: MatchClosedContext, em: EntityManager): Promise<void>;
}
