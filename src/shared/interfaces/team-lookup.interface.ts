import type { EntityManager } from 'typeorm';

export interface ITeamLookup {
  getTeamName(
    userId: string,
    em?: EntityManager,
  ): Promise<{ teamId: string | null; name: string }>;
}
