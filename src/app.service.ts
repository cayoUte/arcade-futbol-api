import { Injectable } from '@nestjs/common';

export interface ServiceInfo {
  service: string;
}

@Injectable()
export class AppService {
  getInfo(): ServiceInfo {
    return { service: 'api' };
  }
}
