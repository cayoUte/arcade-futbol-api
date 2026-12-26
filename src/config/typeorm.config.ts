import { join, sep } from 'node:path';
import type { ConfigService } from '@nestjs/config';
import type { DataSourceOptions } from 'typeorm';
import type { EnvironmentVariables } from './env.validation';

const SOURCE_ROOT = join(__dirname, '..');
const DATABASE_ROOT = join(SOURCE_ROOT, 'database');

function toGlobPath(targetPath: string): string {
  return targetPath.split(sep).join('/');
}

export function appEntityGlobs(sourceRoot: string = SOURCE_ROOT): string[] {
  return [
    toGlobPath(join(sourceRoot, '!(auth)', '**', '*.entity.{ts,js}')),
    toGlobPath(join(sourceRoot, '*.entity.{ts,js}')),
  ];
}

export function authEntityGlobs(sourceRoot: string = SOURCE_ROOT): string[] {
  return [toGlobPath(join(sourceRoot, 'auth', '**', '*.entity.{ts,js}'))];
}

export function appMigrationGlobs(
  databaseRoot: string = DATABASE_ROOT,
): string[] {
  return [toGlobPath(join(databaseRoot, 'migrations', 'app', '*{.ts,.js}'))];
}

export function authMigrationGlobs(
  databaseRoot: string = DATABASE_ROOT,
): string[] {
  return [toGlobPath(join(databaseRoot, 'migrations', 'auth', '*{.ts,.js}'))];
}

export function buildAppDataSourceOptions(
  databaseUrl: string,
): DataSourceOptions {
  return {
    type: 'postgres',
    name: 'app',
    url: databaseUrl,
    schema: 'app',
    entities: appEntityGlobs(),
    migrations: appMigrationGlobs(),
    migrationsRun: false,
    synchronize: false,
    logging: false,
  };
}

export function buildAuthDataSourceOptions(
  databaseUrl: string,
): DataSourceOptions {
  return {
    type: 'postgres',
    name: 'auth',
    url: databaseUrl,
    schema: 'auth',
    entities: authEntityGlobs(),
    migrations: authMigrationGlobs(),
    migrationsRun: false,
    synchronize: false,
    logging: false,
  };
}

export function buildAppTypeOrmOptions(
  config: ConfigService<EnvironmentVariables, true>,
): DataSourceOptions {
  return buildAppDataSourceOptions(config.get('DATABASE_URL', { infer: true }));
}

export function buildAuthTypeOrmOptions(
  config: ConfigService<EnvironmentVariables, true>,
): DataSourceOptions {
  const databaseUrl =
    config.get('DATABASE_URL_AUTH', { infer: true }) ??
    config.get('DATABASE_URL', { infer: true });
  if (!databaseUrl) {
    throw new Error('DATABASE_URL es requerida para configurar TypeORM');
  }

  return buildAuthDataSourceOptions(databaseUrl);
}
