import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StubsModule } from '../shared/stubs/stubs.module';
import { DifficultyLevel } from './entities/difficulty-level.entity';
import { Match } from './entities/match.entity';
import { MatchesController } from './matches.controller';
import { MatchesService } from './matches.service';
import { MatchEvent, MatchEventSchema } from './schemas/match-event.schema';
import { MatchStats, MatchStatsSchema } from './schemas/match-stats.schema';

@Module({
  imports: [
    TypeOrmModule.forFeature([DifficultyLevel, Match], 'app'),
    MongooseModule.forFeature([
      { name: MatchEvent.name, schema: MatchEventSchema },
      { name: MatchStats.name, schema: MatchStatsSchema },
    ]),
    StubsModule,
  ],
  controllers: [MatchesController],
  providers: [MatchesService],
})
export class MatchesModule {}
