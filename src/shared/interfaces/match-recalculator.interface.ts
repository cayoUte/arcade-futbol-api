import type { EntityManager } from 'typeorm';

export interface IMatchRecalculator {
  voidMatch(
    matchId: string,
    adminId: string,
    reason: string,
    em: EntityManager,
  ): Promise<void>;
}
