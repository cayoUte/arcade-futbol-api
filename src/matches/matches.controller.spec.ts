import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DevAuthGuard } from '../shared/auth/dev-auth.guard';
import { PERMISSIONS } from '../shared/auth/permissions';
import { PermissionsGuard } from '../shared/auth/permissions.guard';
import { MatchesController } from './matches.controller';
import { MatchesService } from './matches.service';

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

describe('MatchesController (HTTP)', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalAuthMode = process.env.AUTH_MODE;

  let app: INestApplication<App>;
  let startMock: jest.Mock;

  const playerHeader = JSON.stringify({
    sub: 'user-1',
    roles: ['player'],
    permissions: [PERMISSIONS.MATCHES_PLAY],
  });
  const withoutPermissionHeader = JSON.stringify({
    sub: 'user-1',
    roles: ['player'],
    permissions: [PERMISSIONS.MATCHES_VOID],
  });

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    process.env.AUTH_MODE = 'dev';

    startMock = jest.fn(() => Promise.resolve({ partidaId: 'match-1' }));

    const moduleRef = await Test.createTestingModule({
      controllers: [MatchesController],
      providers: [
        { provide: MatchesService, useValue: { start: startMock } },
        { provide: APP_GUARD, useClass: DevAuthGuard },
        { provide: APP_GUARD, useClass: PermissionsGuard },
      ],
    }).compile();

    app = configureApp(moduleRef);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    process.env.NODE_ENV = originalNodeEnv;
    process.env.AUTH_MODE = originalAuthMode;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    startMock.mockResolvedValue({ partidaId: 'match-1' });
  });

  it('POST /api/matches/start con permiso crea la partida y devuelve partidaId', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/matches/start')
      .set('X-Dev-User', playerHeader)
      .send({ dificultad: 'facil' })
      .expect(201);

    expect(response.body).toEqual({ partidaId: 'match-1' });
    // El userId sale del token (sub), nunca del cuerpo.
    expect(startMock).toHaveBeenCalledWith('user-1', 'facil');
  });

  it('401 sin cabecera X-Dev-User', async () => {
    await request(app.getHttpServer())
      .post('/api/matches/start')
      .send({ dificultad: 'facil' })
      .expect(401);

    expect(startMock).not.toHaveBeenCalled();
  });

  it('403 sin el permiso matches.play', async () => {
    await request(app.getHttpServer())
      .post('/api/matches/start')
      .set('X-Dev-User', withoutPermissionHeader)
      .send({ dificultad: 'facil' })
      .expect(403);

    expect(startMock).not.toHaveBeenCalled();
  });

  it('400 con dificultad invalida', async () => {
    await request(app.getHttpServer())
      .post('/api/matches/start')
      .set('X-Dev-User', playerHeader)
      .send({ dificultad: 'extrema' })
      .expect(400);

    expect(startMock).not.toHaveBeenCalled();
  });

  it('400 con campos extra (userId en el cuerpo)', async () => {
    await request(app.getHttpServer())
      .post('/api/matches/start')
      .set('X-Dev-User', playerHeader)
      .send({ dificultad: 'facil', userId: 'otro-usuario' })
      .expect(400);

    expect(startMock).not.toHaveBeenCalled();
  });

  it('400 sin dificultad', async () => {
    await request(app.getHttpServer())
      .post('/api/matches/start')
      .set('X-Dev-User', playerHeader)
      .send({})
      .expect(400);

    expect(startMock).not.toHaveBeenCalled();
  });
});
