import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import { ProvisioningService } from './provisioning.service';

@Injectable()
export class ProvisioningInterceptor implements NestInterceptor {
  constructor(private readonly provisioning: ProvisioningService) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<{
      user?: { sub?: string };
    }>();
    const userId = request.user?.sub;

    // Rutas publicas (sin usuario en el token): no se toca la base.
    if (userId) {
      await this.provisioning.ensureUser(userId);
    }

    return next.handle();
  }
}
