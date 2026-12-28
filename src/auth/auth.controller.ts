import { Body, Controller, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { Public } from '../shared/auth/public.decorator';
import { ACCESS_TOKEN_TTL_SECONDS, AuthService } from './auth.service';
import type { IssuedSession, RequestMetadata } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import type { AuthSessionResponse } from './dto/auth-session.response';

// Decision (Agente B): nombre y path de la cookie de refresh, reutilizables
// por el Agente D (POST /api/auth/refresh) sin duplicar literales.
export const REFRESH_TOKEN_COOKIE_NAME = 'refresh_token';
export const REFRESH_TOKEN_COOKIE_PATH = '/api/auth';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Post('register')
  @Public()
  async register(
    @Body() dto: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const issued = await this.authService.register(
      dto,
      this.requestMetadata(request),
    );
    this.setRefreshCookie(response, issued);
    return this.toResponse(issued);
  }

  @Post('refresh')
  @Public()
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const issued = await this.authService.refresh(
      this.refreshTokenFrom(request),
    );
    this.setRefreshCookie(response, issued);
    return this.toResponse(issued);
  }

  @Post('login')
  @Public()
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const issued = await this.authService.login(
      dto,
      this.requestMetadata(request),
    );
    this.setRefreshCookie(response, issued);
    return this.toResponse(issued);
  }

  private refreshTokenFrom(request: Request): string {
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const value = cookies?.[REFRESH_TOKEN_COOKIE_NAME];
    return typeof value === 'string' ? value : '';
  }

  private requestMetadata(request: Request): RequestMetadata {
    return {
      userAgent: request.headers['user-agent'] ?? null,
      ip: request.ip ?? request.socket.remoteAddress ?? null,
    };
  }

  private setRefreshCookie(response: Response, issued: IssuedSession): void {
    response.cookie(REFRESH_TOKEN_COOKIE_NAME, issued.refreshToken, {
      httpOnly: true,
      secure: this.isCookieSecure(),
      sameSite: 'strict',
      path: REFRESH_TOKEN_COOKIE_PATH,
      expires: issued.sessionExpiresAt,
    });
  }

  private isCookieSecure(): boolean {
    if (this.configService.get<string>('NODE_ENV') === 'production') {
      return true;
    }
    const cookieSecure = this.configService.get<string | boolean>(
      'COOKIE_SECURE',
    );
    return cookieSecure === true || cookieSecure === 'true';
  }

  private toResponse(issued: IssuedSession): AuthSessionResponse {
    return {
      accessToken: issued.accessToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      user: issued.user,
    };
  }
}
