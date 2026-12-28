import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { createPublicKey, generateKeyPairSync } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { JwtAuthGuard } from '../shared/auth/jwt-auth.guard';
import { JwksController } from './jwks.controller';
import { AUTH_JWT_ALGORITHM, AUTH_JWT_KID, AuthKeysService } from './keys';

function escapeNewlines(pem: string): string {
  return pem.replace(/\n/g, '\\n');
}

async function createApp(
  config: ConfigService,
): Promise<INestApplication<App>> {
  const moduleRef: TestingModule = await Test.createTestingModule({
    controllers: [JwksController],
    providers: [
      AuthKeysService,
      { provide: ConfigService, useValue: config },
      {
        provide: APP_GUARD,
        inject: [ConfigService, Reflector],
        useFactory: (resolvedConfig: ConfigService, reflector: Reflector) =>
          new JwtAuthGuard(reflector, resolvedConfig),
      },
    ],
  }).compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>();
  app.setGlobalPrefix('api');
  await app.init();
  return app;
}

describe('JwksController', () => {
  const pair = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const jwksUrl = 'http://127.0.0.1:1/api/.well-known/jwks.json';

  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createApp(
      new ConfigService({
        JWKS_URL: jwksUrl,
        AUTH_PRIVATE_KEY: escapeNewlines(pair.privateKey),
        AUTH_PUBLIC_KEY: escapeNewlines(pair.publicKey),
      }),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it('expone GET /api/.well-known/jwks.json como ruta publica', async () => {
    const exported = createPublicKey(pair.publicKey).export({
      format: 'jwk',
    });

    await request(app.getHttpServer())
      .get('/api/.well-known/jwks.json')
      .expect(200)
      .expect({
        keys: [
          {
            kty: 'RSA',
            n: exported.n,
            e: exported.e,
            kid: AUTH_JWT_KID,
            alg: AUTH_JWT_ALGORITHM,
            use: 'sig',
          },
        ],
      });
  });

  it('no incluye componentes privados en la respuesta', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/.well-known/jwks.json')
      .expect(200);

    expect(JSON.stringify(response.body)).not.toMatch(
      /"(d|p|q|dp|dq|qi|oth)":/,
    );
  });

  it('responde 503 con mensaje claro si faltan las claves', async () => {
    const appWithoutKeys = await createApp(
      new ConfigService({ JWKS_URL: jwksUrl }),
    );

    try {
      const response = await request(appWithoutKeys.getHttpServer())
        .get('/api/.well-known/jwks.json')
        .expect(503);

      expect(response.body).toMatchObject({ statusCode: 503 });
      expect(JSON.stringify(response.body)).toContain('AUTH_PUBLIC_KEY');
    } finally {
      await appWithoutKeys.close();
    }
  });
});
