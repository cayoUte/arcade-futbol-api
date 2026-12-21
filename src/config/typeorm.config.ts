import { ConfigService } from '@nestjs/config';
import type { DataSourceOptions } from 'typeorm';
import { EnvironmentVariables } from './env.validation';

export function buildAppTypeOrmOptions(
  config: ConfigService<EnvironmentVariables, true>,
): DataSourceOptions {
  return {
    type: 'postgres',
    name: 'app',
    url: config.get('DATABASE_URL', { infer: true }),
    schema: 'app',
    entities: [__dirname + '/../**/*.entity{.ts,.js}'],
    migrations: [__dirname + '/../database/migrations/app/*{.ts,.js}'],
    migrationsRun: false,
    synchronize: false,
    logging: false,
  };
}

export function buildAuthTypeOrmOptions(
  config: ConfigService<EnvironmentVariables, true>,
): DataSourceOptions {
  return {
    type: 'postgres',
    name: 'auth',
    url:
      config.get('DATABASE_URL_AUTH', { infer: true }) ??
      config.get('DATABASE_URL', { infer: true }),
    schema: 'auth',
    entities: [__dirname + '/../**/*.entity{.ts,.js}'],
    migrations: [__dirname + '/../database/migrations/auth/*{.ts,.js}'],
    migrationsRun: false,
    synchronize: false,
    logging: false,
  };
}
