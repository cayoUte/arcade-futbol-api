import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { Permission } from './entities/permission.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { RolePermission } from './entities/role-permission.entity';
import { Role } from './entities/role.entity';
import { Session } from './entities/session.entity';
import { UserRole } from './entities/user-role.entity';
import { User } from './entities/user.entity';
import { JwksController } from './jwks.controller';
import { AuthKeysService } from './keys';

const AUTH_ENTITIES = [
  User,
  Role,
  Permission,
  UserRole,
  RolePermission,
  Session,
  RefreshToken,
  PasswordResetToken,
];

@Module({
  imports: [
    TypeOrmModule.forFeature(AUTH_ENTITIES, 'auth'),
    JwtModule.register({}),
  ],
  controllers: [JwksController, AuthController],
  providers: [AuthKeysService, AuthService],
  exports: [AuthKeysService],
})
export class AuthModule {}
