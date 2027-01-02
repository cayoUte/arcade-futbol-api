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
import { SeasonsController } from './seasons.controller';
import { SeasonsService } from './seasons.service';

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

describe('SeasonsController (HTTP)', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalAuthMode = process.env.AUTH_MODE;

  let app: INestApplication<App>;
  let listMock: jest.Mock;

  const playerHeader = JSON.stringify({
    sub: 'user-1',
    roles: ['player'],
    permissions: [PERMISSIONS.MATCHES_PLAY],
  });

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    process.env.AUTH_MODE = 'dev';

    listMock = jest.fn(() =>
      Promise.resolve({ items: [], total: 0, page: 1, limit: 20 }),
    );

    const moduleRef = await Test.createTestingModule({
      controllers: [SeasonsController],
      providers: [
        { provide: SeasonsService, useValue: { list: listMock } },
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
    listMock.mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });
  });

  it('GET /api/seasons con usuario autenticado devuelve la pagina', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/seasons')
      .set('X-Dev-User', playerHeader)
      .expect(200);

    expect(response.body).toEqual({
      items: [],
      total: 0,
      page: 1,
      limit: 20,
    });
    expect(listMock).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 20 }),
    );
  });

  it('401 sin cabecera X-Dev-User', async () => {
    await request(app.getHttpServer()).get('/api/seasons').expect(401);

    expect(listMock).not.toHaveBeenCalled();
  });

  it('400 con page fuera de rango', async () => {
    await request(app.getHttpServer())
      .get('/api/seasons?page=0')
      .set('X-Dev-User', playerHeader)
      .expect(400);

    expect(listMock).not.toHaveBeenCalled();
  });

  it('400 con limit mayor que 100', async () => {
    await request(app.getHttpServer())
      .get('/api/seasons?limit=101')
      .set('X-Dev-User', playerHeader)
      .expect(400);

    expect(listMock).not.toHaveBeenCalled();
  });
});
