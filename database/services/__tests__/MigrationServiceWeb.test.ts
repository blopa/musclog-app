import { MigrationService } from '../MigrationService.web';

describe('MigrationService on the web', () => {
  it('reports no 1.x database, so a first visit counts as a new install', async () => {
    await expect(new MigrationService().checkOldDatabaseExists()).resolves.toBe(false);
  });
});
