import { Controller, Get } from '@nestjs/common';

export interface ServiceInfo {
  service: string;
}

@Controller()
export class AppController {
  @Get()
  getInfo(): ServiceInfo {
    return { service: 'auth' };
  }
}
