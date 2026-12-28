import {
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcrypt';
import { createHash, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { DataSource } from 'typeorm';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  AuthService,
  INVALID_CREDENTIALS_MESSAGE,
  INVALID_REFRESH_MESSAGE,
  REFRESH_REUSE_GRACE_MS,
  SESSION_INACTIVITY_LIMIT_MS,
  SESSION_TTL_MS,
} from './auth.service';
import { Permission } from './entities/permission.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { Role } from './entities/role.entity';
import { RolePermission } from './entities/role-permission.entity';
import { Session } from './entities/session.entity';
import { User } from './entities/user.entity';
import { UserRole } from './entities/user-role.entity';
import { AUTH_JWT_ALGORITHM, AUTH_JWT_KID } from './keys/auth-keys.constants';
import { AuthKeysService } from './keys/auth-keys.service';
import { JwtAuthGuard } from '../shared/auth/jwt-auth.guard';

interface StoredUser {
  id: string;
  email: string;
  username: string;
  passwordHash: string;
  status: string;
}

function generatePair() {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}

function escapeNewlines(pem: string): string {
  return pem.replace(/\n/g, '\\n');
}

describe('AuthService (registro e inicio de sesion)', () => {
  const pair = generatePair();
  const jwtService = new JwtService();
  const keysService = new AuthKeysService(
    new ConfigService({
      AUTH_PRIVATE_KEY: escapeNewlines(pair.privateKey),
      AUTH_PUBLIC_KEY: escapeNewlines(pair.publicKey),
    }),
  );

  let users: StoredUser[];
  let sessions: Array<Record<string, unknown>>;
  let refreshTokens: Array<Record<string, unknown>>;
  let userRoles: Array<{ userId: string; roleId: number }>;
  let failUserSaveWithUniqueViolation: boolean;
  let sequence: number;
  const findOneCalls: Array<{ entity: unknown; options: unknown }> = [];

  const roles = [{ id: 7, name: 'player', description: null }];
  const permissions = [{ id: 11, code: 'matches.play', description: null }];
  const rolePermissions = [{ roleId: 7, permissionId: 11 }];

  function nextId(prefix: string): string {
    sequence += 1;
    return `${prefix}-${String(sequence).padStart(4, '0')}`;
  }

  function matches(row: object, where: object): boolean {
    return Object.entries(where).every(
      ([key, value]) => (row as Record<string, unknown>)[key] === value,
    );
  }

  function inValues(value: unknown): unknown[] {
    return (value as { value: unknown[] }).value;
  }

  function buildService(): AuthService {
    const em = {
      findOne: jest.fn((entity: unknown, options: { where: unknown }) => {
        findOneCalls.push({ entity, options });
        if (entity === RefreshToken) {
          const where = options.where as { tokenHash: string };
          return Promise.resolve(
            refreshTokens.find((t) => t.tokenHash === where.tokenHash) ?? null,
          );
        }
        if (entity === Session) {
          const where = options.where as { id: string };
          return Promise.resolve(
            sessions.find((s) => s.id === where.id) ?? null,
          );
        }
        if (entity === User) {
          const clauses = (
            Array.isArray(options.where) ? options.where : [options.where]
          ) as Array<Record<string, unknown>>;
          return Promise.resolve(
            users.find((user) =>
              clauses.some((clause) => matches(user, clause)),
            ) ?? null,
          );
        }
        if (entity === Role) {
          return Promise.resolve(
            roles.find((role) => matches(role, options.where as object)) ??
              null,
          );
        }
        return Promise.resolve(null);
      }),
      find: jest.fn((entity: unknown, options: { where: unknown }) => {
        const where = options.where as Record<string, unknown>;
        if (entity === UserRole) {
          return Promise.resolve(
            userRoles.filter((link) => link.userId === where.userId),
          );
        }
        if (entity === Role) {
          const ids = inValues(where.id);
          return Promise.resolve(roles.filter((role) => ids.includes(role.id)));
        }
        if (entity === RolePermission) {
          const ids = inValues(where.roleId);
          return Promise.resolve(
            rolePermissions.filter((link) => ids.includes(link.roleId)),
          );
        }
        if (entity === Permission) {
          const ids = inValues(where.id);
          return Promise.resolve(permissions.filter((p) => ids.includes(p.id)));
        }
        return Promise.resolve([]);
      }),
      create: jest.fn((_entity: unknown, partial: Record<string, unknown>) => ({
        ...partial,
      })),
      save: jest.fn((entity: Record<string, unknown>) => {
        if ('passwordHash' in entity) {
          if (failUserSaveWithUniqueViolation) {
            return Promise.reject(
              Object.assign(new Error('duplicate key'), { code: '23505' }),
            );
          }
          const user = { ...entity, id: nextId('user') } as StoredUser;
          users.push(user);
          return Promise.resolve(user);
        }
        if ('tokenHash' in entity) {
          if ('id' in entity && refreshTokens.some((t) => t.id === entity.id)) {
            return Promise.resolve(entity);
          }
          const stored = { ...entity, id: nextId('refresh-token') };
          refreshTokens.push(stored);
          return Promise.resolve(stored);
        }
        if ('expiresAt' in entity) {
          if ('id' in entity && sessions.some((s) => s.id === entity.id)) {
            return Promise.resolve(entity);
          }
          const session = { ...entity, id: nextId('session') };
          sessions.push(session);
          return Promise.resolve(session);
        }
        if ('userId' in entity && 'roleId' in entity) {
          userRoles.push(entity as { userId: string; roleId: number });
          return Promise.resolve(entity);
        }
        return Promise.resolve(entity);
      }),
    };

    const dataSource = {
      transaction: jest.fn((run: (e: unknown) => Promise<unknown>) => run(em)),
      getRepository: jest.fn(() => ({
        findOne: jest.fn(({ where }: { where: { email: string } }) =>
          Promise.resolve(
            users.find((user) => user.email === where.email) ?? null,
          ),
        ),
      })),
    };

    return new AuthService(
      dataSource as unknown as DataSource,
      keysService,
      jwtService,
    );
  }

  beforeEach(() => {
    users = [];
    sessions = [];
    refreshTokens = [];
    userRoles = [];
    failUserSaveWithUniqueViolation = false;
    sequence = 0;
    findOneCalls.length = 0;
  });

  it('registra al usuario con rol player, sesion de 8 h y solo el hash SHA-256 del refresh', async () => {
    const service = buildService();
    const before = Date.now();

    const issued = await service.register(
      {
        email: ' Jugador@Test.COM ',
        username: ' jugador1 ',
        password: 'Secreto123',
      },
      { userAgent: 'jest-agent', ip: '127.0.0.1' },
    );

    expect(users).toHaveLength(1);
    expect(users[0].email).toBe('jugador@test.com');
    expect(users[0].username).toBe('jugador1');
    expect(users[0].status).toBe('active');
    expect(users[0].passwordHash).toMatch(/^\$2b\$10\$/);
    await expect(compare('Secreto123', users[0].passwordHash)).resolves.toBe(
      true,
    );
    expect(userRoles).toEqual([{ userId: users[0].id, roleId: 7 }]);

    expect(issued.user).toEqual({
      id: users[0].id,
      email: 'jugador@test.com',
      username: 'jugador1',
      roles: ['player'],
    });
    expect(issued.refreshToken).not.toBe(users[0].passwordHash);
    expect(issued.sessionExpiresAt.getTime() - before).toBeGreaterThanOrEqual(
      SESSION_TTL_MS - 5000,
    );
    expect(issued.sessionExpiresAt.getTime() - before).toBeLessThanOrEqual(
      SESSION_TTL_MS + 5000,
    );

    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({
      userId: users[0].id,
      userAgent: 'jest-agent',
      ip: '127.0.0.1',
      revokedAt: null,
      id: issued.sessionId,
    });

    expect(refreshTokens).toHaveLength(1);
    const storedHash = refreshTokens[0].tokenHash as string;
    expect(storedHash).toMatch(/^[0-9a-f]{64}$/);
    expect(storedHash).not.toBe(issued.refreshToken);
    expect(storedHash).toBe(
      createHash('sha256').update(issued.refreshToken).digest('hex'),
    );
    expect(refreshTokens[0]).toMatchObject({
      sessionId: issued.sessionId,
      usedAt: null,
    });
  });

  it('emite un access token RS256 con kid que se verifica con la clave publica del JWKS', async () => {
    const service = buildService();
    const issued = await service.register({
      email: 'jugador@test.com',
      username: 'jugador1',
      password: 'Secreto123',
    });

    const decoded = jwtService.decode<{ header?: Record<string, string> }>(
      issued.accessToken,
      { complete: true },
    );
    expect(decoded?.header).toMatchObject({
      alg: AUTH_JWT_ALGORITHM,
      kid: AUTH_JWT_KID,
    });

    const publishedJwk = keysService.getJwks().keys[0];
    const publicKey = createPublicKey({
      key: publishedJwk,
      format: 'jwk',
    }).export({ type: 'spki', format: 'pem' });

    const payload = await jwtService.verifyAsync<{
      sub: string;
      sid: string;
      roles: string[];
      permissions: string[];
      iat: number;
      exp: number;
    }>(issued.accessToken, { publicKey, algorithms: ['RS256'] });

    expect(payload).toMatchObject({
      sub: issued.user.id,
      sid: issued.sessionId,
      roles: ['player'],
      permissions: ['matches.play'],
    });
    expect(payload.exp - payload.iat).toBe(ACCESS_TOKEN_TTL_SECONDS);
  });

  it('rechaza el registro duplicado por email o por username con 409', async () => {
    const service = buildService();
    await service.register({
      email: 'jugador@test.com',
      username: 'jugador1',
      password: 'Secreto123',
    });

    await expect(
      service.register({
        email: 'JUGADOR@test.com',
        username: 'otro_nombre',
        password: 'Secreto123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    await expect(
      service.register({
        email: 'otra@test.com',
        username: 'jugador1',
        password: 'Secreto123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('convierte la violacion de la restriccion unica (23505) en 409', async () => {
    const service = buildService();
    failUserSaveWithUniqueViolation = true;

    await expect(
      service.register({
        email: 'jugador@test.com',
        username: 'jugador1',
        password: 'Secreto123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('responde 503 si el rol player no esta configurado', async () => {
    roles.pop();
    try {
      const service = buildService();
      await expect(
        service.register({
          email: 'jugador@test.com',
          username: 'jugador1',
          password: 'Secreto123',
        }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    } finally {
      roles.push({ id: 7, name: 'player', description: null });
    }
  });

  it('inicia sesion con credenciales correctas creando una sesion nueva', async () => {
    const service = buildService();
    await service.register({
      email: 'jugador@test.com',
      username: 'jugador1',
      password: 'Secreto123',
    });

    const issued = await service.login({
      email: 'JUGADOR@Test.com',
      password: 'Secreto123',
    });

    expect(issued.user.email).toBe('jugador@test.com');
    expect(sessions).toHaveLength(2);
    expect(refreshTokens).toHaveLength(2);
  });

  it('responde 401 con el mismo mensaje ante contrasenia incorrecta, email inexistente y usuario bloqueado', async () => {
    const service = buildService();
    await service.register({
      email: 'jugador@test.com',
      username: 'jugador1',
      password: 'Secreto123',
    });

    const wrongPassword = await service
      .login({ email: 'jugador@test.com', password: 'Clave9999' })
      .catch((error: unknown) => error);
    const unknownEmail = await service
      .login({ email: 'nadie@test.com', password: 'Clave9999' })
      .catch((error: unknown) => error);

    users[0].status = 'blocked';
    const blockedUser = await service
      .login({ email: 'jugador@test.com', password: 'Secreto123' })
      .catch((error: unknown) => error);

    for (const error of [wrongPassword, unknownEmail, blockedUser]) {
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect((error as UnauthorizedException).message).toBe(
        INVALID_CREDENTIALS_MESSAGE,
      );
      expect((error as UnauthorizedException).getStatus()).toBe(401);
    }
  });

  it('el token emitido es aceptado por JwtAuthGuard contra el JWKS publicado', async () => {
    const service = buildService();
    const issued = await service.register({
      email: 'jugador@test.com',
      username: 'jugador1',
      password: 'Secreto123',
    });

    const server: Server = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(keysService.getJwks()));
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });

    try {
      const address = server.address() as AddressInfo;
      const jwksUrl = `http://127.0.0.1:${address.port}/.well-known/jwks.json`;
      const guard = new JwtAuthGuard(
        new Reflector(),
        new ConfigService({ JWKS_URL: jwksUrl }),
      );
      const request = {
        headers: { authorization: `Bearer ${issued.accessToken}` },
        user: undefined,
      };
      const context = {
        getHandler: () => (() => undefined) as unknown,
        getClass: () => AuthService as unknown,
        switchToHttp: () => ({ getRequest: () => request }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.user).toMatchObject({
        sub: issued.user.id,
        sid: issued.sessionId,
        roles: ['player'],
        permissions: ['matches.play'],
      });
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  });

  describe('refresh (Agente D)', () => {
    async function registerAndLogin() {
      const service = buildService();
      const issued = await service.register({
        email: 'jugador@test.com',
        username: 'jugador1',
        password: 'Secreto123',
      });
      return { service, issued };
    }

    it('rota: marca used_at, emite un par nuevo en la misma sesion y actualiza last_used_at', async () => {
      const { service, issued } = await registerAndLogin();
      const previousLastUsedAt = sessions[0].lastUsedAt as Date;

      const rotated = await service.refresh(issued.refreshToken);

      expect(rotated.sessionId).toBe(issued.sessionId);
      expect(rotated.user.id).toBe(issued.user.id);
      expect(rotated.refreshToken).not.toBe(issued.refreshToken);
      // Sin asercion sobre el access token: firmado en el mismo segundo con
      // los mismos claims, el JWT puede ser identico al anterior.
      expect(sessions).toHaveLength(1);
      expect(refreshTokens).toHaveLength(2);
      expect(refreshTokens[0].usedAt).toBeInstanceOf(Date);
      expect(refreshTokens[1].usedAt).toBeNull();
      expect(refreshTokens[1].sessionId).toBe(issued.sessionId);
      expect(refreshTokens[1].tokenHash).toBe(
        createHash('sha256').update(rotated.refreshToken).digest('hex'),
      );
      expect((sessions[0].lastUsedAt as Date).getTime()).toBeGreaterThanOrEqual(
        previousLastUsedAt.getTime(),
      );

      // El bloqueo pesimista se pidio para el token y para la sesion.
      const lockedEntities = findOneCalls
        .filter(
          (call) =>
            (call.options as { lock?: { mode?: string } }).lock?.mode ===
            'pessimistic_write',
        )
        .map((call) => call.entity);
      expect(lockedEntities).toContain(RefreshToken);
      expect(lockedEntities).toContain(Session);
    });

    it('CA-12: reutilizar un token viejo fuera de la gracia revoca la sesion y el siguiente refresh da 401', async () => {
      const { service, issued } = await registerAndLogin();
      const rotated = await service.refresh(issued.refreshToken);

      refreshTokens[0].usedAt = new Date(
        Date.now() - REFRESH_REUSE_GRACE_MS - 1000,
      );

      const reuseError = await service
        .refresh(issued.refreshToken)
        .catch((error: unknown) => error);
      expect(reuseError).toBeInstanceOf(UnauthorizedException);
      expect((reuseError as UnauthorizedException).message).toBe(
        INVALID_REFRESH_MESSAGE,
      );
      // La revocacion quedo confirmada pese a responder 401.
      expect(sessions[0].revokedAt).toBeInstanceOf(Date);

      await expect(service.refresh(rotated.refreshToken)).rejects.toMatchObject(
        { status: 401 },
      );
    });

    it('reutilizar dentro de los 10 s de gracia no revoca y emite un par nuevo', async () => {
      const { service, issued } = await registerAndLogin();
      const rotated = await service.refresh(issued.refreshToken);

      const again = await service.refresh(issued.refreshToken);

      expect(sessions[0].revokedAt).toBeNull();
      expect(again.sessionId).toBe(issued.sessionId);
      expect(again.refreshToken).not.toBe(rotated.refreshToken);
      expect(again.refreshToken).not.toBe(issued.refreshToken);
      expect(sessions).toHaveLength(1);
    });

    it('rechaza cuando la sesion ya paso las 8 h', async () => {
      const { service, issued } = await registerAndLogin();
      sessions[0].expiresAt = new Date(Date.now() - 1000);

      await expect(service.refresh(issued.refreshToken)).rejects.toMatchObject({
        status: 401,
      });
      expect(sessions[0].revokedAt).toBeNull();
    });

    it('rechaza tras 30 min sin uso y acepta dentro del limite (tiempo simulado)', async () => {
      const { service, issued } = await registerAndLogin();

      sessions[0].lastUsedAt = new Date(
        Date.now() - SESSION_INACTIVITY_LIMIT_MS - 1000,
      );
      await expect(service.refresh(issued.refreshToken)).rejects.toMatchObject({
        status: 401,
      });

      sessions[0].lastUsedAt = new Date(
        Date.now() - SESSION_INACTIVITY_LIMIT_MS + 60_000,
      );
      await expect(service.refresh(issued.refreshToken)).resolves.toMatchObject(
        { sessionId: issued.sessionId },
      );
    });

    it('rechaza si la sesion esta revocada o el usuario esta bloqueado', async () => {
      const { service, issued } = await registerAndLogin();

      sessions[0].revokedAt = new Date();
      await expect(service.refresh(issued.refreshToken)).rejects.toMatchObject({
        status: 401,
      });

      sessions[0].revokedAt = null;
      users[0].status = 'blocked';
      await expect(service.refresh(issued.refreshToken)).rejects.toMatchObject({
        status: 401,
      });
    });

    it('rechaza token vacio o inexistente con 401', async () => {
      const { service } = await registerAndLogin();

      await expect(service.refresh('')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      await expect(service.refresh('token-inexistente')).rejects.toMatchObject({
        status: 401,
      });
    });
  });
});
