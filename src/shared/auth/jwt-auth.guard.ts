import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { JwksClient } from 'jwks-rsa';
import type { JwtPayload } from './jwt-payload.interface';
import { IS_PUBLIC_KEY } from './public.decorator';

interface RequestWithAuth {
  headers?: Record<string, string | string[] | undefined>;
  user?: JwtPayload;
}

interface DecodedJwt {
  header?: {
    kid?: unknown;
    alg?: unknown;
  };
}

const JWKS_CACHE_MAX_AGE_MS = 10 * 60 * 1000;

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly jwksClient: JwksClient;
  private readonly jwtService = new JwtService();

  constructor(
    private readonly reflector: Reflector,
    config: ConfigService,
  ) {
    const jwksUri = config.get<string>('JWKS_URL');
    if (!jwksUri) {
      throw new Error('JWKS_URL es requerida para validar tokens JWT');
    }

    this.jwksClient = new JwksClient({
      jwksUri,
      cache: true,
      cacheMaxEntries: 5,
      cacheMaxAge: JWKS_CACHE_MAX_AGE_MS,
      rateLimit: true,
      jwksRequestsPerMinute: 10,
      timeout: 5000,
    });
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const token = this.extractBearerToken(request);
    request.user = await this.verifyToken(token);
    return true;
  }

  private extractBearerToken(request: RequestWithAuth): string {
    const header = request.headers?.authorization;
    const raw = Array.isArray(header) ? header[0] : header;

    if (!raw) {
      throw new UnauthorizedException('Token de acceso requerido');
    }

    const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
    if (!match) {
      throw new UnauthorizedException('Cabecera Authorization invalida');
    }

    return match[1];
  }

  private async verifyToken(token: string): Promise<JwtPayload> {
    try {
      const decoded = this.jwtService.decode<DecodedJwt | null>(token, {
        complete: true,
      });
      const kid = decoded?.header?.kid;
      if (typeof kid !== 'string' || kid.length === 0) {
        throw new UnauthorizedException('Token sin kid');
      }

      const signingKey = await this.jwksClient.getSigningKey(kid);
      const publicKey = signingKey.getPublicKey();
      const verified = await this.jwtService.verifyAsync<object>(token, {
        publicKey,
        algorithms: ['RS256'],
      });

      return this.parsePayload(verified);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Token de acceso invalido');
    }
  }

  private parsePayload(value: unknown): JwtPayload {
    if (typeof value !== 'object' || value === null) {
      throw new UnauthorizedException('Payload del token invalido');
    }

    const body = value as Record<string, unknown>;
    if (typeof body.sub !== 'string' || body.sub.trim() === '') {
      throw new UnauthorizedException('Payload del token invalido');
    }
    if (typeof body.sid !== 'string' || body.sid.trim() === '') {
      throw new UnauthorizedException('Payload del token invalido');
    }
    if (
      typeof body.iat !== 'number' ||
      typeof body.exp !== 'number' ||
      !this.isStringArray(body.roles) ||
      !this.isStringArray(body.permissions)
    ) {
      throw new UnauthorizedException('Payload del token invalido');
    }

    return {
      sub: body.sub,
      sid: body.sid,
      roles: body.roles,
      permissions: body.permissions,
      iat: body.iat,
      exp: body.exp,
    };
  }

  private isStringArray(value: unknown): value is string[] {
    return (
      Array.isArray(value) && value.every((item) => typeof item === 'string')
    );
  }
}
