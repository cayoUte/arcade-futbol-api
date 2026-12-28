import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource } from '@nestjs/typeorm';
import { compare, hash } from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { In } from 'typeorm';
import type { DataSource, EntityManager } from 'typeorm';
import { Permission } from './entities/permission.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { Role } from './entities/role.entity';
import { RolePermission } from './entities/role-permission.entity';
import { Session } from './entities/session.entity';
import { User } from './entities/user.entity';
import { UserRole } from './entities/user-role.entity';
import { AUTH_JWT_ALGORITHM, AUTH_JWT_KID } from './keys/auth-keys.constants';
import { AuthKeysService } from './keys/auth-keys.service';
import type { JwtPayload } from '../shared/auth/jwt-payload.interface';

export const BCRYPT_COST = 10;
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
export const SESSION_INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
export const REFRESH_REUSE_GRACE_MS = 10_000;

export const INVALID_CREDENTIALS_MESSAGE = 'Credenciales invalidas';
export const INVALID_REFRESH_MESSAGE = 'Token de renovacion invalido';
export const USER_EXISTS_MESSAGE =
  'Ya existe una cuenta con ese email o usuario';

const PLAYER_ROLE = 'player';

// Hash bcrypt valido (costo 10) usado para comparar contra un hash ficticio
// cuando el email no existe, sin filtrar por tiempos si la cuenta existe.
const DUMMY_PASSWORD_HASH =
  '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export interface RegisterInput {
  email: string;
  username: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RequestMetadata {
  userAgent?: string | null;
  ip?: string | null;
}

export interface IssuedSession {
  user: {
    id: string;
    email: string;
    username: string;
    roles: string[];
  };
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  sessionExpiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectDataSource('auth') private readonly dataSource: DataSource,
    private readonly authKeysService: AuthKeysService,
    private readonly jwtService: JwtService,
  ) {}

  async register(
    input: RegisterInput,
    metadata: RequestMetadata = {},
  ): Promise<IssuedSession> {
    const email = normalizeEmail(input.email);
    const username = input.username.trim();
    // Se calcula antes de abrir la transaccion para no sostener la conexion.
    const passwordHash = await hash(input.password, BCRYPT_COST);

    try {
      return await this.dataSource.transaction(async (em) => {
        const existing = await em.findOne(User, {
          where: [{ email }, { username }],
        });
        if (existing) {
          throw new ConflictException(USER_EXISTS_MESSAGE);
        }

        const playerRole = await em.findOne(Role, {
          where: { name: PLAYER_ROLE },
        });
        if (!playerRole) {
          throw new ServiceUnavailableException(
            'El rol player no esta configurado',
          );
        }

        const user = await em.save(
          em.create(User, {
            email,
            username,
            passwordHash,
            status: 'active',
          }),
        );

        await em.save(
          em.create(UserRole, { userId: user.id, roleId: playerRole.id }),
        );

        return this.issueSession(em, user, metadata);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(USER_EXISTS_MESSAGE);
      }
      throw error;
    }
  }

  async login(
    input: LoginInput,
    metadata: RequestMetadata = {},
  ): Promise<IssuedSession> {
    const email = normalizeEmail(input.email);
    const user = await this.dataSource
      .getRepository(User)
      .findOne({ where: { email } });

    const passwordOk = await compare(
      input.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    // Usuario inexistente, contrasenia incorrecta y usuario bloqueado
    // responden lo mismo: 401 con el mismo mensaje.
    if (!user || !passwordOk || user.status !== 'active') {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    return this.dataSource.transaction(async (em) =>
      this.issueSession(em, user, metadata),
    );
  }

  /**
   * Renovacion con rotacion (Agente D). Decision: dentro de la gracia de
   * reuso (10 s) se emite un par nuevo en la misma sesion, porque la base
   * solo guarda hashes y no se puede devolver el par anterior.
   */
  async refresh(refreshToken: string): Promise<IssuedSession> {
    if (!refreshToken) {
      throw new UnauthorizedException(INVALID_REFRESH_MESSAGE);
    }
    const tokenHash = hashRefreshToken(refreshToken);

    // La devolucion (no la excepcion) cierra la transaccion: al detectar una
    // reutilizacion fuera de gracia se revoca la sesion dentro de la
    // transaccion y esa revocacion queda confirmada al cerrarla, antes de
    // lanzar el 401 fuera de ella. Si se lanzara dentro, el rollback la
    // desharia. El token se bloquea para evitar dos rotaciones simultaneas.
    const issued = await this.dataSource.transaction(async (em) => {
      const storedToken = await em.findOne(RefreshToken, {
        where: { tokenHash },
        lock: { mode: 'pessimistic_write' },
      });
      if (!storedToken) {
        return null;
      }

      const session = await em.findOne(Session, {
        where: { id: storedToken.sessionId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!session) {
        return null;
      }

      const now = new Date();

      if (
        storedToken.usedAt &&
        now.getTime() - storedToken.usedAt.getTime() > REFRESH_REUSE_GRACE_MS
      ) {
        session.revokedAt = now;
        await em.save(session);
        return null;
      }

      const user = await em.findOne(User, { where: { id: session.userId } });
      if (!user || user.status !== 'active') {
        return null;
      }
      if (session.revokedAt) {
        return null;
      }
      if (now.getTime() >= session.expiresAt.getTime()) {
        return null;
      }
      if (
        now.getTime() - session.lastUsedAt.getTime() >
        SESSION_INACTIVITY_LIMIT_MS
      ) {
        return null;
      }
      if (
        !storedToken.usedAt &&
        storedToken.expiresAt.getTime() <= now.getTime()
      ) {
        return null;
      }

      if (!storedToken.usedAt) {
        storedToken.usedAt = now;
        await em.save(storedToken);
      }
      session.lastUsedAt = now;
      await em.save(session);

      const newRefreshToken = randomBytes(32).toString('base64url');
      await em.save(
        em.create(RefreshToken, {
          sessionId: session.id,
          tokenHash: hashRefreshToken(newRefreshToken),
          expiresAt: session.expiresAt,
          usedAt: null,
        }),
      );

      const { accessToken, roles } = await this.signAccessToken(
        em,
        user,
        session.id,
      );

      return {
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          roles,
        },
        accessToken,
        refreshToken: newRefreshToken,
        sessionId: session.id,
        sessionExpiresAt: session.expiresAt,
      } satisfies IssuedSession;
    });

    if (!issued) {
      throw new UnauthorizedException(INVALID_REFRESH_MESSAGE);
    }
    return issued;
  }

  private async issueSession(
    em: EntityManager,
    user: User,
    metadata: RequestMetadata,
  ): Promise<IssuedSession> {
    const now = new Date();
    const sessionExpiresAt = new Date(now.getTime() + SESSION_TTL_MS);
    const refreshToken = randomBytes(32).toString('base64url');

    const session = await em.save(
      em.create(Session, {
        userId: user.id,
        userAgent: truncate(metadata.userAgent, 255),
        ip: truncate(metadata.ip, 45),
        lastUsedAt: now,
        expiresAt: sessionExpiresAt,
        revokedAt: null,
      }),
    );

    await em.save(
      em.create(RefreshToken, {
        sessionId: session.id,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: sessionExpiresAt,
        usedAt: null,
      }),
    );

    const { accessToken, roles } = await this.signAccessToken(
      em,
      user,
      session.id,
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        roles,
      },
      accessToken,
      refreshToken,
      sessionId: session.id,
      sessionExpiresAt,
    };
  }

  private async signAccessToken(
    em: EntityManager,
    user: User,
    sessionId: string,
  ): Promise<{ accessToken: string; roles: string[]; permissions: string[] }> {
    const { roles, permissions } = await this.loadRolesAndPermissions(
      em,
      user.id,
    );

    const claims: Omit<JwtPayload, 'iat' | 'exp'> = {
      sub: user.id,
      sid: sessionId,
      roles,
      permissions,
    };
    const accessToken = await this.jwtService.signAsync(claims, {
      algorithm: AUTH_JWT_ALGORITHM,
      keyid: AUTH_JWT_KID,
      privateKey: this.authKeysService.getPrivateKey(),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    });

    return { accessToken, roles, permissions };
  }

  private async loadRolesAndPermissions(
    em: EntityManager,
    userId: string,
  ): Promise<{ roles: string[]; permissions: string[] }> {
    const userRoles = await em.find(UserRole, { where: { userId } });
    const roleIds = [...new Set(userRoles.map((link) => link.roleId))];
    if (roleIds.length === 0) {
      return { roles: [], permissions: [] };
    }

    const roleRows = await em.find(Role, { where: { id: In(roleIds) } });
    const rolePermissions = await em.find(RolePermission, {
      where: { roleId: In(roleIds) },
    });
    const permissionIds = [
      ...new Set(rolePermissions.map((link) => link.permissionId)),
    ];
    const permissionRows =
      permissionIds.length > 0
        ? await em.find(Permission, {
            where: { id: In(permissionIds) },
          })
        : [];

    return {
      roles: roleRows.map((role) => role.name),
      permissions: permissionRows.map((permission) => permission.code),
    };
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function truncate(value: string | null | undefined, length: number) {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length <= length ? trimmed : trimmed.slice(0, length);
}

function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const candidate = error as {
    code?: unknown;
    driverError?: { code?: unknown };
  };
  return candidate.code === '23505' || candidate.driverError?.code === '23505';
}
