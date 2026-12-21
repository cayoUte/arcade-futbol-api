export interface IDisplayNameResolver {
  resolve(userIds: string[]): Promise<Map<string, string>>;
}
