import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { createAuthGuard } from './auth-guard.factory';
import { DevAuthGuard } from './dev-auth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('createAuthGuard', () => {
  const reflector = new Reflector();
  const jwksUrl = 'http://localhost:3000/api/.well-known/jwks.json';

  function config(values: Record<string, string>): ConfigService {
    return new ConfigService({ JWKS_URL: jwksUrl, ...values });
  }

  it('usa DevAuthGuard con AUTH_MODE=dev y NODE_ENV=development', () => {
    const guard = createAuthGuard(
      config({ AUTH_MODE: 'dev', NODE_ENV: 'development' }),
      reflector,
    );

    expect(guard).toBeInstanceOf(DevAuthGuard);
  });

  it('usa JwtAuthGuard con AUTH_MODE=jwt', () => {
    const guard = createAuthGuard(
      config({ AUTH_MODE: 'jwt', NODE_ENV: 'development' }),
      reflector,
    );

    expect(guard).toBeInstanceOf(JwtAuthGuard);
  });

  it('usa JwtAuthGuard con AUTH_MODE=dev fuera de development', () => {
    const production = createAuthGuard(
      config({ AUTH_MODE: 'dev', NODE_ENV: 'production' }),
      reflector,
    );
    const test = createAuthGuard(
      config({ AUTH_MODE: 'dev', NODE_ENV: 'test' }),
      reflector,
    );

    expect(production).toBeInstanceOf(JwtAuthGuard);
    expect(test).toBeInstanceOf(JwtAuthGuard);
  });
});
