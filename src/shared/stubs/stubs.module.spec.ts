import { Test, TestingModule } from '@nestjs/testing';
import type { EntityManager } from 'typeorm';
import {
  ACHIEVEMENTS_EVALUATOR,
  DISPLAY_NAME_RESOLVER,
  MATCH_RECALCULATOR,
  NOTIFIER,
  STANDINGS_APPLIER,
  STATS_APPLIER,
  TEAM_LOOKUP,
} from '../interfaces/injection-tokens';
import type { IAchievementsEvaluator } from '../interfaces/achievements-evaluator.interface';
import type { IDisplayNameResolver } from '../interfaces/display-name-resolver.interface';
import type { IMatchRecalculator } from '../interfaces/match-recalculator.interface';
import type { MatchClosedContext } from '../interfaces/match-closed-context';
import type { INotifier } from '../interfaces/notifier.interface';
import type { IStandingsApplier } from '../interfaces/standings-applier.interface';
import type { IStatsApplier } from '../interfaces/stats-applier.interface';
import type { ITeamLookup } from '../interfaces/team-lookup.interface';
import { StubsModule } from './stubs.module';

describe('StubsModule', () => {
  let moduleRef: TestingModule;
  let logSpy: jest.SpyInstance;
  const em = {} as EntityManager;
  const ctx: MatchClosedContext = {
    matchId: 'match-1',
    userId: 'user-1',
    seasonId: null,
    difficultyId: 1,
    goalsFor: 2,
    goalsAgainst: 1,
    result: {
      partidaId: 'match-1',
      duracionSeg: 300,
      marcador: { local: 2, rival: 1 },
      goles: [],
      tiros: [],
    },
  };

  beforeAll(async () => {
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    moduleRef = await Test.createTestingModule({
      imports: [StubsModule],
    }).compile();
  });

  afterAll(async () => {
    logSpy.mockRestore();
    await moduleRef.close();
  });

  it('inyecta IStatsApplier e IStandingsApplier con sus tokens', async () => {
    const stats = moduleRef.get<IStatsApplier>(STATS_APPLIER);
    const standings = moduleRef.get<IStandingsApplier>(STANDINGS_APPLIER);

    await expect(stats.apply(ctx, em)).resolves.toBeUndefined();
    await expect(stats.revert(ctx, em)).resolves.toBeUndefined();
    await expect(standings.apply(ctx, em)).resolves.toBeUndefined();
    await expect(standings.revert(ctx, em)).resolves.toBeUndefined();
  });

  it('inyecta IAchievementsEvaluator, INotifier e IMatchRecalculator', async () => {
    const achievements = moduleRef.get<IAchievementsEvaluator>(
      ACHIEVEMENTS_EVALUATOR,
    );
    const notifier = moduleRef.get<INotifier>(NOTIFIER);
    const recalculator = moduleRef.get<IMatchRecalculator>(MATCH_RECALCULATOR);

    await expect(achievements.evaluate(ctx, em)).resolves.toEqual([]);
    await expect(achievements.revoke(ctx, em)).resolves.toBeUndefined();
    await expect(
      notifier.notify('user-1', 'match_voided', { matchId: 'match-1' }),
    ).resolves.toBeUndefined();
    await expect(
      recalculator.voidMatch('match-1', 'admin-1', 'motivo valido', em),
    ).resolves.toBeUndefined();
  });

  it('inyecta ITeamLookup con el nombre por defecto "Mi equipo"', async () => {
    const teamLookup = moduleRef.get<ITeamLookup>(TEAM_LOOKUP);

    await expect(teamLookup.getTeamName('user-1')).resolves.toEqual({
      teamId: null,
      name: 'Mi equipo',
    });
  });

  it('inyecta IDisplayNameResolver con el nombre por defecto "Jugador"', async () => {
    const resolver = moduleRef.get<IDisplayNameResolver>(DISPLAY_NAME_RESOLVER);

    const names = await resolver.resolve(['user-1', 'user-2']);

    expect(names).toBeInstanceOf(Map);
    expect(names.get('user-1')).toBe('Jugador');
    expect(names.get('user-2')).toBe('Jugador');
  });
});
