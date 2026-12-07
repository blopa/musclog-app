import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import User from '@/database/models/User';

it('defaults an existing profile to right and persists handedness changes', async () => {
  const user = await database.write(() =>
    database.get<User>('users').create((record) => {
      record.fullName = 'Test';
      record.gender = 'other';
    })
  );

  expect(user.handedness).toBe('right');
  await user.updateProfile({ handedness: 'left' });
  expect((await database.get<User>('users').find(user.id)).handedness).toBe('left');
  await user.updateProfile({ handedness: 'both' });
  expect((await database.get<User>('users').find(user.id)).handedness).toBe('both');
});
