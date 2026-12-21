import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { IAchievementsEvaluator } from '../interfaces/achievements-evaluator.interface';
import type { MatchClosedContext } from '../interfaces/match-closed-context';

@Injectable()
export class AchievementsEvaluatorStub implements IAchievementsEvaluator {
  evaluate(ctx: MatchClosedContext, _em: EntityManager): Promise<string[]> {
    console.log(
      `[StubsModule] IAchievementsEvaluator.evaluate(matchId=${ctx.matchId})`,
    );
    return Promise.resolve([]);
  }

  revoke(ctx: MatchClosedContext, _em: EntityManager): Promise<void> {
    console.log(
      `[StubsModule] IAchievementsEvaluator.revoke(matchId=${ctx.matchId})`,
    );
    return Promise.resolve();
  }
}
