import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { IMatchRecalculator } from '../interfaces/match-recalculator.interface';

@Injectable()
export class MatchRecalculatorStub implements IMatchRecalculator {
  voidMatch(
    matchId: string,
    adminId: string,
    _reason: string,
    _em: EntityManager,
  ): Promise<void> {
    console.log(
      `[StubsModule] IMatchRecalculator.voidMatch(matchId=${matchId}, adminId=${adminId})`,
    );
    return Promise.resolve();
  }
}
