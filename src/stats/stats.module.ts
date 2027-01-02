import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserStats } from './entities/user-stats.entity';

@Module({
  imports: [TypeOrmModule.forFeature([UserStats], 'app')],
})
export class StatsModule {}
