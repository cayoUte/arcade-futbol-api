import { Injectable } from '@nestjs/common';
import type { INotifier } from '../interfaces/notifier.interface';

@Injectable()
export class NotifierStub implements INotifier {
  notify(userId: string, type: string, _payload: object): Promise<void> {
    console.log(
      `[StubsModule] INotifier.notify(userId=${userId}, type=${type})`,
    );
    return Promise.resolve();
  }
}
