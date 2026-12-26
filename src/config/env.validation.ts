import { plainToInstance } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export enum AuthMode {
  Dev = 'dev',
  Jwt = 'jwt',
}

export class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'test', 'production'])
  NODE_ENV?: string;

  @IsString()
  DATABASE_URL!: string;

  @IsOptional()
  @IsString()
  DATABASE_URL_AUTH?: string;

  @IsString()
  MONGO_URL!: string;

  @IsString()
  JWKS_URL!: string;

  @IsEnum(AuthMode)
  AUTH_MODE: AuthMode = AuthMode.Dev;

  @IsOptional()
  @IsString()
  AUTH_PRIVATE_KEY?: string;

  @IsOptional()
  @IsString()
  AUTH_PUBLIC_KEY?: string;

  @IsOptional()
  @IsString()
  ALLOWED_ORIGIN?: string;

  @IsOptional()
  @IsBoolean()
  COOKIE_SECURE: boolean = false;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsOptional()
  @IsBoolean()
  DATABASE_ENABLED: boolean = false;

  @IsOptional()
  @IsString()
  ADMIN_SEED_PASSWORD?: string;
}

const TEST_DEFAULTS: Record<string, unknown> = {
  DATABASE_URL: 'postgres://test:test@localhost:5432/arcade_futbol_test',
  MONGO_URL: 'mongodb://localhost:27017/arcade_futbol_test',
  JWKS_URL: 'http://localhost:3000/api/.well-known/jwks.json',
  AUTH_MODE: 'dev',
};

export function validateEnv(
  config: Record<string, unknown>,
  options?: { useTestDefaults?: boolean },
): EnvironmentVariables {
  const useTestDefaults =
    options?.useTestDefaults ?? process.env.NODE_ENV === 'test';
  const source = useTestDefaults ? { ...TEST_DEFAULTS, ...config } : config;

  const normalized: Record<string, unknown> = { ...source };

  if (source.COOKIE_SECURE === 'true' || source.COOKIE_SECURE === true) {
    normalized.COOKIE_SECURE = true;
  } else if (
    source.COOKIE_SECURE === 'false' ||
    source.COOKIE_SECURE === false
  ) {
    normalized.COOKIE_SECURE = false;
  }

  if (source.DATABASE_ENABLED === 'true' || source.DATABASE_ENABLED === true) {
    normalized.DATABASE_ENABLED = true;
  } else if (
    source.DATABASE_ENABLED === 'false' ||
    source.DATABASE_ENABLED === false
  ) {
    normalized.DATABASE_ENABLED = false;
  } else if (source.DATABASE_ENABLED === '') {
    delete normalized.DATABASE_ENABLED;
  }

  if (source.PORT !== undefined && source.PORT !== '') {
    normalized.PORT = Number(source.PORT);
  } else if (source.PORT === '') {
    delete normalized.PORT;
  }

  const validated = plainToInstance(EnvironmentVariables, normalized, {
    enableImplicitConversion: false,
  });

  const errors = validateSync(validated, {
    skipMissingProperties: false,
    whitelist: true,
  });

  if (errors.length > 0) {
    const messages = errors
      .map((error) => Object.values(error.constraints ?? {}).join(', '))
      .filter((message) => message.length > 0)
      .join('; ');
    throw new Error(`Configuracion de entorno invalida: ${messages}`);
  }

  return validated;
}
