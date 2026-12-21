import { ConfigService } from '@nestjs/config';
import type { MongooseModuleOptions } from '@nestjs/mongoose';
import { EnvironmentVariables } from './env.validation';

export function buildMongooseOptions(
  config: ConfigService<EnvironmentVariables, true>,
): MongooseModuleOptions {
  return {
    uri: config.get('MONGO_URL', { infer: true }),
  };
}
