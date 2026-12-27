import type { CanActivate } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { DevAuthGuard } from './dev-auth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';

export function createAuthGuard(
  config: ConfigService,
  reflector: Reflector,
): CanActivate {
  const authMode = config.get<string>('AUTH_MODE') ?? 'dev';
  const nodeEnv = config.get<string>('NODE_ENV');

  if (authMode === 'dev' && nodeEnv === 'development') {
    return new DevAuthGuard(reflector);
  }

  return new JwtAuthGuard(reflector, config);
}
