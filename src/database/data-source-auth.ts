import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { buildAuthDataSourceOptions } from '../config/typeorm.config';

loadEnv({ quiet: true });

const databaseUrl = process.env.DATABASE_URL_AUTH ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL_AUTH o DATABASE_URL es requerida para configurar TypeORM del esquema auth',
  );
}

export const AuthDataSource = new DataSource(
  buildAuthDataSourceOptions(databaseUrl),
);
