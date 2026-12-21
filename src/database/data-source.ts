import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';

loadEnv();

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL es requerida para configurar TypeORM');
}

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: databaseUrl,
  schema: 'app',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/app/*{.ts,.js}'],
  migrationsRun: false,
  synchronize: false,
  logging: false,
});

export const AuthDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL_AUTH ?? databaseUrl,
  schema: 'auth',
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/auth/*{.ts,.js}'],
  migrationsRun: false,
  synchronize: false,
  logging: false,
});
