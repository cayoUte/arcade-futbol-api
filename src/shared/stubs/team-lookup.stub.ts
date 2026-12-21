import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { ITeamLookup } from '../interfaces/team-lookup.interface';

@Injectable()
export class TeamLookupStub implements ITeamLookup {
  getTeamName(
    userId: string,
    _em?: EntityManager,
  ): Promise<{ teamId: string | null; name: string }> {
    console.log(`[StubsModule] ITeamLookup.getTeamName(userId=${userId})`);
    return Promise.resolve({ teamId: null, name: 'Mi equipo' });
  }
}
