import * as os from 'node:os';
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

export function shouldConnectDatabases(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.NODE_ENV !== 'test') {
    return true;
  }
  return env.DATABASE_ENABLED === 'true';
}

const databasesEnabled = shouldConnectDatabases();
const isTestEnvironment = process.env.NODE_ENV === 'test';

const TEST_TYPEORM_OPTIONS: { retryAttempts?: number; retryDelay?: number } =
  isTestEnvironment ? { retryAttempts: 0, retryDelay: 0 } : {};

const TEST_MONGOOSE_OPTIONS: {
  retryAttempts?: number;
  retryDelay?: number;
  serverSelectionTimeoutMS?: number;
  runtimeAdapters?: { os: typeof os };
} = isTestEnvironment
  ? {
      retryAttempts: 0,
      retryDelay: 0,
      serverSelectionTimeoutMS: 2000,
      runtimeAdapters: { os },
    }
  : {};

@Global()
@Module({
  imports: databasesEnabled
    ? [
        TypeOrmModule.forRootAsync({
          name: 'app',
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
            ...buildAppTypeOrmOptions(config),
            ...TEST_TYPEORM_OPTIONS,
          }),
        }),
        TypeOrmModule.forRootAsync({
          name: 'auth',
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
            ...buildAuthTypeOrmOptions(config),
            ...TEST_TYPEORM_OPTIONS,
          }),
        }),
        MongooseModule.forRootAsync({
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
            ...buildMongooseOptions(config),
            ...TEST_MONGOOSE_OPTIONS,
          }),
        }),
      ]
    : [],
  exports: databasesEnabled ? [TypeOrmModule, MongooseModule] : [],
})
export class DatabaseModule {}
