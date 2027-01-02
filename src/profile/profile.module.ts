import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlayerProfile } from './entities/player-profile.entity';
import { ProvisioningInterceptor } from './provisioning.interceptor';
import { ProvisioningService } from './provisioning.service';

@Module({
  imports: [TypeOrmModule.forFeature([PlayerProfile], 'app')],
  providers: [
    ProvisioningService,
    {
      provide: APP_INTERCEPTOR,
      useClass: ProvisioningInterceptor,
    },
  ],
})
export class ProfileModule {}
