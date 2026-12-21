import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { IStatsApplier } from '../interfaces/stats-applier.interface';
import type { MatchClosedContext } from '../interfaces/match-closed-context';

@Injectable()
export class StatsApplierStub implements IStatsApplier {
  apply(ctx: MatchClosedContext, _em: EntityManager): Promise<void> {
    console.log(`[StubsModule] IStatsApplier.apply(matchId=${ctx.matchId})`);
    return Promise.resolve();
  }

  revert(ctx: MatchClosedContext, _em: EntityManager): Promise<void> {
    console.log(`[StubsModule] IStatsApplier.revert(matchId=${ctx.matchId})`);
    return Promise.resolve();
  }
}
