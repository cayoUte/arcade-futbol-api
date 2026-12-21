export interface INotifier {
  notify(userId: string, type: string, payload: object): Promise<void>;
}
