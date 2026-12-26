import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import type { ServiceInfo } from './app.service';
import { Public } from './shared/auth/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @Public()
  getInfo(): ServiceInfo {
    return this.appService.getInfo();
  }
}
