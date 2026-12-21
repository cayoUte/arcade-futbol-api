export interface JwtPayload {
  sub: string;
  sid: string;
  roles: string[];
  permissions: string[];
  iat: number;
  exp: number;
}
