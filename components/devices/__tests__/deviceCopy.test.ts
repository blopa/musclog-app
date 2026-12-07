import { readFileSync } from 'fs';
import { join } from 'path';

import { DEVICE_ERROR_COPY, DEVICE_STATUS_KEYS } from '@/components/devices/deviceCopy';
import { DEVICE_ERROR_CATEGORY } from '@/utils/devices/deviceErrors';

const english = JSON.parse(
  readFileSync(join(__dirname, '../../../lang/locales/en-us/devices.json'), 'utf8')
);

const lookup = (key: string): unknown =>
  key.split('.').reduce<any>((node, part) => node?.[part], english);

describe('device copy', () => {
  it('has a title and a body for every error code', () => {
    for (const code of Object.keys(DEVICE_ERROR_CATEGORY)) {
      const message = DEVICE_ERROR_COPY[code as keyof typeof DEVICE_ERROR_COPY];

      expect(typeof lookup(message.titleKey)).toBe('string');
      expect(typeof lookup(message.bodyKey)).toBe('string');
    }
  });

  it('has a label for every status', () => {
    for (const key of Object.values(DEVICE_STATUS_KEYS)) {
      expect(typeof lookup(key)).toBe('string');
    }
  });
});
