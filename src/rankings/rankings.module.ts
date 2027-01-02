import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeasonStanding } from './entities/season-standing.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SeasonStanding], 'app')],
})
export class RankingsModule {}
