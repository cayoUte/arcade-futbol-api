import { Injectable } from '@nestjs/common';
import type { IDisplayNameResolver } from '../interfaces/display-name-resolver.interface';

@Injectable()
export class DisplayNameResolverStub implements IDisplayNameResolver {
  resolve(userIds: string[]): Promise<Map<string, string>> {
    console.log(
      `[StubsModule] IDisplayNameResolver.resolve(userIds=${userIds.length})`,
    );
    return Promise.resolve(
      new Map(userIds.map((userId) => [userId, 'Jugador'])),
    );
  }
}
