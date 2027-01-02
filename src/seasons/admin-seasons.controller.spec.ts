import {
  ConflictException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AdminSeasonsController } from './admin-seasons.controller';
import { DevAuthGuard } from '../shared/auth/dev-auth.guard';
import { PERMISSIONS } from '../shared/auth/permissions';
import { PermissionsGuard } from '../shared/auth/permissions.guard';
import type { CreateSeasonDto } from './dto/create-season.dto';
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

const VALID_BODY = {
  name: 'Temporada 1',
  startsAt: '2027-01-01T00:00:00.000Z',
  endsAt: '2027-02-01T00:00:00.000Z',
};
const SEASON_ID = '11111111-1111-1111-1111-111111111111';

describe('AdminSeasonsController (HTTP)', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalAuthMode = process.env.AUTH_MODE;

  let app: INestApplication<App>;
  let createMock: jest.Mock;
  let updateMock: jest.Mock;
  let capturedCreate: CreateSeasonDto | undefined;

  const adminHeader = JSON.stringify({
    sub: 'admin-1',
    roles: ['admin'],
    permissions: [PERMISSIONS.SEASONS_MANAGE],
  });
  const playerHeader = JSON.stringify({
    sub: 'user-1',
    roles: ['player'],
    permissions: [PERMISSIONS.MATCHES_PLAY],
  });

  beforeAll(async () => {
    process.env.NODE_ENV = 'development';
    process.env.AUTH_MODE = 'dev';

    createMock = jest.fn((dto: CreateSeasonDto) => {
      capturedCreate = dto;
      return Promise.resolve({
        id: SEASON_ID,
        status: 'draft',
        ...VALID_BODY,
      });
    });
    updateMock = jest.fn(() =>
      Promise.resolve({ id: SEASON_ID, status: 'active', ...VALID_BODY }),
    );

    const moduleRef = await Test.createTestingModule({
      controllers: [AdminSeasonsController],
      providers: [
        {
          provide: SeasonsService,
          useValue: { create: createMock, update: updateMock },
        },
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
    capturedCreate = undefined;
    createMock.mockImplementation((dto: CreateSeasonDto) => {
      capturedCreate = dto;
      return Promise.resolve({
        id: SEASON_ID,
        status: 'draft',
        ...VALID_BODY,
      });
    });
    updateMock.mockResolvedValue({
      id: SEASON_ID,
      status: 'active',
      ...VALID_BODY,
    });
  });

  it('POST /api/admin/seasons con seasons.manage crea y devuelve 201', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/seasons')
      .set('X-Dev-User', adminHeader)
      .send(VALID_BODY)
      .expect(201);

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(capturedCreate?.name).toBe('Temporada 1');
    expect(capturedCreate?.startsAt).toBeInstanceOf(Date);
    expect(capturedCreate?.endsAt).toBeInstanceOf(Date);
  });

  it('401 sin cabecera X-Dev-User', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/seasons')
      .send(VALID_BODY)
      .expect(401);

    expect(createMock).not.toHaveBeenCalled();
  });

  it('403 para un player sin seasons.manage', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/seasons')
      .set('X-Dev-User', playerHeader)
      .send(VALID_BODY)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/admin/seasons/${SEASON_ID}`)
      .set('X-Dev-User', playerHeader)
      .send({ status: 'active' })
      .expect(403);

    expect(createMock).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
  });

  it('400 con fecha invalida en el cuerpo', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/seasons')
      .set('X-Dev-User', adminHeader)
      .send({ ...VALID_BODY, startsAt: 'no-es-fecha' })
      .expect(400);

    expect(createMock).not.toHaveBeenCalled();
  });

  it('400 si se envia status al crear (campo no permitido)', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/seasons')
      .set('X-Dev-User', adminHeader)
      .send({ ...VALID_BODY, status: 'active' })
      .expect(400);

    expect(createMock).not.toHaveBeenCalled();
  });

  it('PATCH /api/admin/seasons/:id activa con permiso', async () => {
    await request(app.getHttpServer())
      .patch(`/api/admin/seasons/${SEASON_ID}`)
      .set('X-Dev-User', adminHeader)
      .send({ status: 'active' })
      .expect(200);

    expect(updateMock).toHaveBeenCalledWith(SEASON_ID, { status: 'active' });
  });

  it('400 con id no uuid en PATCH', async () => {
    await request(app.getHttpServer())
      .patch('/api/admin/seasons/no-es-uuid')
      .set('X-Dev-User', adminHeader)
      .send({ status: 'active' })
      .expect(400);

    expect(updateMock).not.toHaveBeenCalled();
  });

  it('400 con status fuera del enum en PATCH', async () => {
    await request(app.getHttpServer())
      .patch(`/api/admin/seasons/${SEASON_ID}`)
      .set('X-Dev-User', adminHeader)
      .send({ status: 'archived' })
      .expect(400);

    expect(updateMock).not.toHaveBeenCalled();
  });

  it('404 si la temporada no existe', async () => {
    updateMock.mockRejectedValue(
      new NotFoundException('Temporada no encontrada'),
    );

    await request(app.getHttpServer())
      .patch(`/api/admin/seasons/${SEASON_ID}`)
      .set('X-Dev-User', adminHeader)
      .send({ status: 'active' })
      .expect(404);
  });

  it('409 si ya hay otra temporada activa', async () => {
    updateMock.mockRejectedValue(
      new ConflictException('Ya existe una temporada activa'),
    );

    await request(app.getHttpServer())
      .patch(`/api/admin/seasons/${SEASON_ID}`)
      .set('X-Dev-User', adminHeader)
      .send({ status: 'active' })
      .expect(409);
  });
});
