import { shouldConnectDatabases } from './database.module';

describe('DatabaseModule', () => {
  describe('shouldConnectDatabases', () => {
    it('no habilita conexiones con NODE_ENV=test sin la bandera exacta', () => {
      expect(shouldConnectDatabases({ NODE_ENV: 'test' })).toBe(false);
      expect(
        shouldConnectDatabases({
          NODE_ENV: 'test',
          DATABASE_ENABLED: 'false',
        }),
      ).toBe(false);
      expect(
        shouldConnectDatabases({
          NODE_ENV: 'test',
          DATABASE_ENABLED: 'TRUE',
        }),
      ).toBe(false);
      expect(
        shouldConnectDatabases({
          NODE_ENV: 'test',
          DATABASE_ENABLED: '1',
        }),
      ).toBe(false);
    });

    it('habilita conexiones con NODE_ENV=test y DATABASE_ENABLED=true', () => {
      expect(
        shouldConnectDatabases({
          NODE_ENV: 'test',
          DATABASE_ENABLED: 'true',
        }),
      ).toBe(true);
    });

    it('mantiene las conexiones habilitadas fuera de NODE_ENV=test', () => {
      expect(shouldConnectDatabases({ NODE_ENV: 'development' })).toBe(true);
      expect(shouldConnectDatabases({})).toBe(true);
    });
  });
});
