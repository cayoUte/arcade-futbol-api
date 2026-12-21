import type { EntityManager } from 'typeorm';
import type { MatchClosedContext } from './match-closed-context';

export interface IAchievementsEvaluator {
  evaluate(ctx: MatchClosedContext, em: EntityManager): Promise<string[]>;
  revoke(ctx: MatchClosedContext, em: EntityManager): Promise<void>;
}
