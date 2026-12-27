import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { JwtPayload } from './jwt-payload.interface';
import { IS_PUBLIC_KEY } from './public.decorator';

const DEV_TOKEN_TTL_SECONDS = 15 * 60;

interface RequestWithDevUser {
  headers?: Record<string, string | string[] | undefined>;
  user?: JwtPayload;
}

@Injectable()
export class DevAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    if (
      process.env.NODE_ENV !== 'development' ||
      process.env.AUTH_MODE !== 'dev'
    ) {
      throw new UnauthorizedException(
        'DevAuthGuard solo esta activo con NODE_ENV=development y AUTH_MODE=dev',
      );
    }

    const request = context.switchToHttp().getRequest<RequestWithDevUser>();
    const header = request.headers?.['x-dev-user'];
    const raw = Array.isArray(header) ? header[0] : header;

    if (!raw) {
      throw new UnauthorizedException('Falta la cabecera X-Dev-User');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new UnauthorizedException(
        'La cabecera X-Dev-User no es un JSON valido',
      );
    }

    if (typeof parsed !== 'object' || parsed === null) {
      throw new UnauthorizedException(
        'La cabecera X-Dev-User debe ser un objeto JSON',
      );
    }

    const body = parsed as Record<string, unknown>;
    const sub = body.sub;
    if (typeof sub !== 'string' || sub.trim() === '') {
      throw new UnauthorizedException('X-Dev-User requiere un sub valido');
    }

    const now = Math.floor(Date.now() / 1000);
    const sid =
      typeof body.sid === 'string' && body.sid.trim() !== ''
        ? body.sid
        : 'dev-session';

    const payload: JwtPayload = {
      sub,
      sid,
      roles: this.parseStringArray(body.roles, 'roles'),
      permissions: this.parseStringArray(body.permissions, 'permissions'),
      iat: now,
      exp: now + DEV_TOKEN_TTL_SECONDS,
    };

    request.user = payload;
    return true;
  }

  private parseStringArray(value: unknown, field: string): string[] {
    if (value === undefined) {
      return [];
    }
    if (
      !Array.isArray(value) ||
      !value.every((item) => typeof item === 'string')
    ) {
      throw new UnauthorizedException(
        `X-Dev-User: ${field} debe ser un arreglo de strings`,
      );
    }
    return value;
  }
}
