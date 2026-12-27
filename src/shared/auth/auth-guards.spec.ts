import { Body, Controller, Get, Post, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { IsString, Length } from 'class-validator';
import { createPublicKey, generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import type { App } from 'supertest/types';
import { CurrentUser } from './current-user.decorator';
import { DevAuthGuard } from './dev-auth.guard';
import type { JwtPayload } from './jwt-payload.interface';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PERMISSIONS } from './permissions';
import { PermissionsGuard } from './permissions.guard';
import { Public } from './public.decorator';
import { RequirePermissions } from './require-permissions.decorator';

const TEST_KID = 'test-kid';
const PLAYER_PAYLOAD = {
  sub: 'player-1',
  sid: 'session-1',
  roles: ['player'],
  permissions: [PERMISSIONS.MATCHES_PLAY],
};
const ADMIN_PAYLOAD = {
  sub: 'admin-1',
  sid: 'session-2',
  roles: ['admin'],
  permissions: [PERMISSIONS.MATCHES_VOID],
};

class ExampleDto {
  @IsString()
  @Length(3, 20)
  name!: string;
}

@Controller('example')
class ExampleController {
  @Post()
  @RequirePermissions(PERMISSIONS.MATCHES_VOID)
  create(
    @Body() dto: ExampleDto,
    @CurrentUser() user: JwtPayload,
  ): { name: string; sub: string } {
    return { name: dto.name, sub: user.sub };
  }

  @Get('public')
  @Public()
  ping(): { ok: boolean } {
    return { ok: true };
  }
}

function configureApp(moduleRef: TestingModule): INestApplication<App> {
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  return app;
}

describe('Guards de autenticacion y permisos', () => {
  const signer = new JwtService();
  const originalNodeEnv = process.env.NODE_ENV;
  const originalAuthMode = process.env.AUTH_MODE;

  let server: Server;
  let jwksUrl = '';
  let privateKeyPem = '';
  let jwtApp: INestApplication<App>;
  let devApp: INestApplication<App>;

  beforeAll(async () => {
    const pair = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    privateKeyPem = pair.privateKey;

    const jwk = createPublicKey(pair.publicKey).export({
      format: 'jwk',
    }) as Record<string, unknown>;
    const body = JSON.stringify({
      keys: [{ ...jwk, kid: TEST_KID, alg: 'RS256', use: 'sig' }],
    });

    server = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(body);
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address() as AddressInfo;
    jwksUrl = `http://127.0.0.1:${address.port}/.well-known/jwks.json`;

    process.env.NODE_ENV = 'development';
    process.env.AUTH_MODE = 'dev';

    const jwtModule = await Test.createTestingModule({
      controllers: [ExampleController],
      providers: [
        {
          provide: ConfigService,
          useValue: new ConfigService({ JWKS_URL: jwksUrl }),
        },
        {
          provide: APP_GUARD,
          inject: [ConfigService, Reflector],
          useFactory: (config: ConfigService, reflector: Reflector) =>
            new JwtAuthGuard(reflector, config),
        },
        { provide: APP_GUARD, useClass: PermissionsGuard },
      ],
    }).compile();
    jwtApp = configureApp(jwtModule);
    await jwtApp.init();

    const devModule = await Test.createTestingModule({
      controllers: [ExampleController],
      providers: [
        { provide: APP_GUARD, useClass: DevAuthGuard },
        { provide: APP_GUARD, useClass: PermissionsGuard },
      ],
    }).compile();
    devApp = configureApp(devModule);
    await devApp.init();
  });

  afterAll(async () => {
    await jwtApp.close();
    await devApp.close();
    process.env.NODE_ENV = originalNodeEnv;
    process.env.AUTH_MODE = originalAuthMode;
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  function signToken(payload: Record<string, unknown>): string {
    return signer.sign(payload, {
      algorithm: 'RS256',
      keyid: TEST_KID,
      privateKey: privateKeyPem,
      expiresIn: 900,
    });
  }

  describe('con JwtAuthGuard', () => {
    it('400 con DTO invalido y token con permiso', () => {
      return request(jwtApp.getHttpServer())
        .post('/api/example')
        .set('Authorization', `Bearer ${signToken(ADMIN_PAYLOAD)}`)
        .send({ name: 'x' })
        .expect(400);
    });

    it('401 sin token', () => {
      return request(jwtApp.getHttpServer())
        .post('/api/example')
        .send({ name: 'valido' })
        .expect(401);
    });

    it('403 con token valido sin el permiso requerido', () => {
      return request(jwtApp.getHttpServer())
        .post('/api/example')
        .set('Authorization', `Bearer ${signToken(PLAYER_PAYLOAD)}`)
        .send({ name: 'valido' })
        .expect(403);
    });

    it('201 con token valido, permiso y DTO valido', async () => {
      const response = await request(jwtApp.getHttpServer())
        .post('/api/example')
        .set('Authorization', `Bearer ${signToken(ADMIN_PAYLOAD)}`)
        .send({ name: 'valido' })
        .expect(201);

      expect(response.body).toEqual({ name: 'valido', sub: 'admin-1' });
    });

    it('permite el acceso a una ruta @Public sin token', () => {
      return request(jwtApp.getHttpServer())
        .get('/api/example/public')
        .expect(200)
        .expect({ ok: true });
    });
  });

  describe('con DevAuthGuard', () => {
    const devAdmin = JSON.stringify({
      sub: 'admin-1',
      roles: ['admin'],
      permissions: [PERMISSIONS.MATCHES_VOID],
    });
    const devPlayer = JSON.stringify({
      sub: 'player-1',
      roles: ['player'],
      permissions: [PERMISSIONS.MATCHES_PLAY],
    });

    it('400 con DTO invalido y usuario con permiso', () => {
      return request(devApp.getHttpServer())
        .post('/api/example')
        .set('X-Dev-User', devAdmin)
        .send({ name: 'x' })
        .expect(400);
    });

    it('401 sin cabecera X-Dev-User', () => {
      return request(devApp.getHttpServer())
        .post('/api/example')
        .send({ name: 'valido' })
        .expect(401);
    });

    it('403 sin el permiso requerido', () => {
      return request(devApp.getHttpServer())
        .post('/api/example')
        .set('X-Dev-User', devPlayer)
        .send({ name: 'valido' })
        .expect(403);
    });

    it('201 con usuario, permiso y DTO valido', async () => {
      const response = await request(devApp.getHttpServer())
        .post('/api/example')
        .set('X-Dev-User', devAdmin)
        .send({ name: 'valido' })
        .expect(201);

      expect(response.body).toEqual({ name: 'valido', sub: 'admin-1' });
    });

    it('permite el acceso a una ruta @Public sin X-Dev-User', () => {
      return request(devApp.getHttpServer())
        .get('/api/example/public')
        .expect(200)
        .expect({ ok: true });
    });
  });
});
