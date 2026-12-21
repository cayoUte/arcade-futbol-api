import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { IStandingsApplier } from '../interfaces/standings-applier.interface';
import type { MatchClosedContext } from '../interfaces/match-closed-context';

@Injectable()
export class StandingsApplierStub implements IStandingsApplier {
  apply(ctx: MatchClosedContext, _em: EntityManager): Promise<void> {
    console.log(
      `[StubsModule] IStandingsApplier.apply(matchId=${ctx.matchId})`,
    );
    return Promise.resolve();
  }

  revert(ctx: MatchClosedContext, _em: EntityManager): Promise<void> {
    console.log(
      `[StubsModule] IStandingsApplier.revert(matchId=${ctx.matchId})`,
    );
    return Promise.resolve();
  }
}
