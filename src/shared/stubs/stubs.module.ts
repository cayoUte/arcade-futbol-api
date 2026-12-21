import { Module } from '@nestjs/common';
import {
  ACHIEVEMENTS_EVALUATOR,
  DISPLAY_NAME_RESOLVER,
  MATCH_RECALCULATOR,
  NOTIFIER,
  STANDINGS_APPLIER,
  STATS_APPLIER,
  TEAM_LOOKUP,
} from '../interfaces/injection-tokens';
import { AchievementsEvaluatorStub } from './achievements-evaluator.stub';
import { DisplayNameResolverStub } from './display-name-resolver.stub';
import { MatchRecalculatorStub } from './match-recalculator.stub';
import { NotifierStub } from './notifier.stub';
import { StandingsApplierStub } from './standings-applier.stub';
import { StatsApplierStub } from './stats-applier.stub';
import { TeamLookupStub } from './team-lookup.stub';

const STUB_PROVIDERS = [
  { provide: STATS_APPLIER, useClass: StatsApplierStub },
  { provide: STANDINGS_APPLIER, useClass: StandingsApplierStub },
  { provide: ACHIEVEMENTS_EVALUATOR, useClass: AchievementsEvaluatorStub },
  { provide: NOTIFIER, useClass: NotifierStub },
  { provide: MATCH_RECALCULATOR, useClass: MatchRecalculatorStub },
  { provide: TEAM_LOOKUP, useClass: TeamLookupStub },
  { provide: DISPLAY_NAME_RESOLVER, useClass: DisplayNameResolverStub },
];

@Module({
  providers: STUB_PROVIDERS,
  exports: STUB_PROVIDERS.map((provider) => provider.provide),
})
export class StubsModule {}
