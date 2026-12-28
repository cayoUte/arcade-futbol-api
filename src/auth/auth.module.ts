import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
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
  imports: [TypeOrmModule.forFeature(AUTH_ENTITIES, 'auth')],
  controllers: [JwksController],
  providers: [AuthKeysService],
  exports: [AuthKeysService],
})
export class AuthModule {}
