import {
  ConflictException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AuthController } from './auth.controller';
import {
  AuthService,
  INVALID_CREDENTIALS_MESSAGE,
  INVALID_REFRESH_MESSAGE,
} from './auth.service';
import type { IssuedSession } from './auth.service';

const ISSUED: IssuedSession = {
  user: {
    id: 'user-1',
    email: 'jugador@test.com',
    username: 'jugador1',
    roles: ['player'],
  },
  accessToken: 'token-de-acceso',
  refreshToken: 'token-de-refresco',
  sessionId: 'session-1',
  sessionExpiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
};

function configureApp(moduleRef: TestingModule): INestApplication<App> {
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  return app;
}

describe('AuthController (HTTP)', () => {
  let app: INestApplication<App>;
  let registerMock: jest.Mock;
  let loginMock: jest.Mock;
  let refreshMock: jest.Mock;

  beforeAll(async () => {
    registerMock = jest.fn((dto: { email: string }) =>
      dto.email === 'dup@test.com'
        ? Promise.reject(new ConflictException('Ya existe una cuenta'))
        : Promise.resolve(ISSUED),
    );
    loginMock = jest.fn((dto: { email: string; password: string }) =>
      dto.password !== 'Secreto123'
        ? Promise.reject(new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE))
        : Promise.resolve(ISSUED),
    );
    refreshMock = jest.fn((token: string) =>
      token === 'token-de-refresco'
        ? Promise.resolve({
            ...ISSUED,
            accessToken: 'token-renovado',
            refreshToken: 'token-de-refresco-2',
          })
        : Promise.reject(new UnauthorizedException(INVALID_REFRESH_MESSAGE)),
    );

    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: {
            register: registerMock,
            login: loginMock,
            refresh: refreshMock,
          },
        },
        {
          provide: ConfigService,
          useValue: new ConfigService({
            COOKIE_SECURE: 'true',
            NODE_ENV: 'development',
          }),
        },
      ],
    }).compile();

    app = configureApp(moduleRef);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('POST /api/auth/register responde 201, cookie de refresh y ningun hash en el cuerpo', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .set('User-Agent', 'jest-agent')
      .send({
        email: 'Jugador@Test.com',
        username: 'jugador1',
        password: 'Secreto123',
      })
      .expect(201);

    expect(response.body).toEqual({
      accessToken: 'token-de-acceso',
      tokenType: 'Bearer',
      expiresIn: 900,
      user: {
        id: 'user-1',
        email: 'jugador@test.com',
        username: 'jugador1',
        roles: ['player'],
      },
    });
    const rawBody = JSON.stringify(response.body);
    expect(rawBody).not.toContain('token-de-refresco');
    expect(rawBody).not.toContain('passwordHash');
    expect(rawBody).not.toContain('password_hash');
    expect(rawBody).not.toContain('tokenHash');
    expect(rawBody).not.toContain('token_hash');

    const cookies = response.headers['set-cookie'] as unknown as string[];
    expect(cookies).toHaveLength(1);
    expect(cookies[0]).toContain('refresh_token=token-de-refresco');
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('SameSite=Strict');
    expect(cookies[0]).toContain('Path=/api/auth');
    expect(cookies[0]).toContain('Secure');

    expect(registerMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'jugador@test.com',
        username: 'jugador1',
      }),
      expect.objectContaining({ userAgent: 'jest-agent' }),
    );
  });

  it('POST /api/auth/register con contrasenia debil responde 400', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'jugador@test.com',
        username: 'jugador1',
        password: 'abcdefgh',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'jugador@test.com',
        username: 'jugador1',
        password: 'abc123',
      })
      .expect(400);

    expect(registerMock).not.toHaveBeenCalled();
  });

  it('POST /api/auth/register con contrasenia de mas de 72 bytes responde 400', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'jugador@test.com',
        username: 'jugador1',
        password: `a1${'b'.repeat(71)}`,
      })
      .expect(400);

    expect(registerMock).not.toHaveBeenCalled();
  });

  it('POST /api/auth/register duplicado responde 409', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'dup@test.com',
        username: 'jugador1',
        password: 'Secreto123',
      })
      .expect(409);
  });

  it('POST /api/auth/register con propiedad no declarada responde 400', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'jugador@test.com',
        username: 'jugador1',
        password: 'Secreto123',
        roles: ['admin'],
      })
      .expect(400);

    expect(registerMock).not.toHaveBeenCalled();
  });

  it('POST /api/auth/login correcto responde 201 con cookie de refresh', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'jugador@test.com', password: 'Secreto123' })
      .expect(201);

    expect(response.body).toMatchObject({
      accessToken: 'token-de-acceso',
    });
    const cookies = response.headers['set-cookie'] as unknown as string[];
    expect(cookies[0]).toContain('refresh_token=token-de-refresco');
    expect(cookies[0]).toContain('HttpOnly');
  });

  it('POST /api/auth/login incorrecto responde 401', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'jugador@test.com', password: 'mala' })
      .expect(401);
  });

  it('POST /api/auth/refresh con cookie valida rota y responde 201 con la cookie nueva', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', 'refresh_token=token-de-refresco')
      .expect(201);

    expect(refreshMock).toHaveBeenCalledWith('token-de-refresco');
    expect(response.body).toMatchObject({
      accessToken: 'token-renovado',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(JSON.stringify(response.body)).not.toContain('token-de-refresco-2');

    const cookies = response.headers['set-cookie'] as unknown as string[];
    expect(cookies[0]).toContain('refresh_token=token-de-refresco-2');
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('SameSite=Strict');
    expect(cookies[0]).toContain('Path=/api/auth');
  });

  it('POST /api/auth/refresh sin cookie o con cookie invalida responde 401', async () => {
    await request(app.getHttpServer()).post('/api/auth/refresh').expect(401);

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', 'refresh_token=basura')
      .expect(401);
  });
});
