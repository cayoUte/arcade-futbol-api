import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EnvironmentVariables } from './env.validation';
import { buildMongooseOptions } from './mongoose.config';
import {
  buildAppTypeOrmOptions,
  buildAuthTypeOrmOptions,
} from './typeorm.config';

const isTest = process.env.NODE_ENV === 'test';

@Global()
@Module({
  imports: isTest
    ? []
    : [
        TypeOrmModule.forRootAsync({
          name: 'app',
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
            buildAppTypeOrmOptions(config),
        }),
        TypeOrmModule.forRootAsync({
          name: 'auth',
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
            buildAuthTypeOrmOptions(config),
        }),
        MongooseModule.forRootAsync({
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
            buildMongooseOptions(config),
        }),
      ],
  exports: isTest ? [] : [TypeOrmModule, MongooseModule],
})
export class DatabaseModule {}
