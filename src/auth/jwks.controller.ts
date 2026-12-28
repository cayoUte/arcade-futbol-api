import { Controller, Get } from '@nestjs/common';
import { Public } from '../shared/auth/public.decorator';
import { AuthKeysService } from './keys';
import type { JwksDocument } from './keys';

@Controller('.well-known')
export class JwksController {
  constructor(private readonly authKeysService: AuthKeysService) {}

  @Get('jwks.json')
  @Public()
  getJwks(): JwksDocument {
    return this.authKeysService.getJwks();
  }
}
