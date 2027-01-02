import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminSeasonsController } from './admin-seasons.controller';
import { Season } from './entities/season.entity';
import { SeasonsController } from './seasons.controller';
import { SeasonsService } from './seasons.service';

@Module({
  imports: [TypeOrmModule.forFeature([Season], 'app')],
  controllers: [SeasonsController, AdminSeasonsController],
  providers: [SeasonsService],
})
export class SeasonsModule {}
