import { openRow, sealRow, type TableRow } from '@/database/portableRows';

jest.mock('@/utils/encryptionKeyStorage', () => ({
  getStoredEncryptionKey: jest.fn(async () => 'test-encryption-key'),
  storeEncryptionKey: jest.fn(async () => undefined),
  deleteStoredEncryptionKey: jest.fn(async () => undefined),
}));

const loggedFood: TableRow = {
  id: 'log',
  amount: 150,
  logged_food_name: 'Greek yoghurt',
  logged_calories: 97.5,
  logged_protein: 10.25,
  logged_carbs: 3.75,
  logged_fat: 5.5,
  logged_fiber: 1.25,
  logged_micros_json: '{"sodium":0.125}',
};

const SEALED_ROWS: [string, TableRow, string[]][] = [
  ['nutrition_logs', loggedFood, Object.keys(loggedFood).filter((key) => key.startsWith('logged'))],
  [
    'saved_for_later_items',
    loggedFood,
    Object.keys(loggedFood).filter((key) => key.startsWith('logged')),
  ],
  ['saved_for_later_groups', { id: 'group', note: 'Sunday dinner leftovers' }, ['note']],
  ['user_metrics', { id: 'metric', value: 80.5, unit: 'kg', date: 1000 }, ['value', 'unit']],
  ['scale_readings', { id: 'scale', payload: '{"weight kg": 80.5}' }, ['payload']],
  ['meal_prep_records', { id: 'prep', payload: '{"batch name": "Chilli"}' }, ['payload']],
];

describe('openRow and sealRow', () => {
  it.each(SEALED_ROWS)('round trips a %s row through ciphertext', async (table, row, secret) => {
    const sealed = await sealRow(table, row);

    for (const column of secret) {
      expect(String(sealed[column])).not.toBe('');
      expect(String(sealed[column])).not.toContain(String(row[column]));
    }

    await expect(openRow(table, sealed)).resolves.toEqual(row);
  });

  it.each(['foods', 'notes'])('returns a %s row unchanged', async (table) => {
    const row = { id: 'a', note: 'plain', payload: 'plain' };

    await expect(sealRow(table, row)).resolves.toBe(row);
    await expect(openRow(table, row)).resolves.toBe(row);
  });

  it.each(['scale_readings', 'meal_prep_records'])(
    'rejects an unreadable %s payload',
    async (table) => {
      await expect(openRow(table, { id: 'a', payload: 'not ciphertext' })).rejects.toThrow();
      await expect(openRow(table, { id: 'a', payload: '' })).rejects.toThrow();

      const list = await sealRow(table, { id: 'a', payload: '[1,2]' });

      await expect(openRow(table, list)).rejects.toThrow();
    }
  );
});
