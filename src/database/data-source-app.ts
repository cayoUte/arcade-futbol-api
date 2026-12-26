import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import { buildAppDataSourceOptions } from '../config/typeorm.config';

loadEnv({ quiet: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL es requerida para configurar TypeORM del esquema app',
  );
}

export const AppDataSource = new DataSource(
  buildAppDataSourceOptions(databaseUrl),
);
