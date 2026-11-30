import fs from 'fs';
import path from 'path';

import {
  isSupporterSellingEnabledFor,
  isSupporterStorePlatform,
  SUPPORTER_IOS_SELLING_IN_RELEASE,
} from '@/utils/supporter/supporterAvailability';

const root = path.resolve(__dirname, '../../..');
const FLAG = 'EXPO_PUBLIC_HIDE_SUPPORTER_UI';

describe('isSupporterSellingEnabledFor', () => {
  it('is on for Android', () => {
    expect(isSupporterSellingEnabledFor({ platform: 'android', hide: undefined })).toBe(true);
  });

  it('is off on web, which has no store', () => {
    expect(isSupporterStorePlatform('web')).toBe(false);
    expect(isSupporterSellingEnabledFor({ platform: 'web', hide: undefined, dev: true })).toBe(
      false
    );
  });

  it('is on for iOS only in a development build while the release is not in', () => {
    expect(SUPPORTER_IOS_SELLING_IN_RELEASE).toBe(false);
    expect(isSupporterSellingEnabledFor({ platform: 'ios', hide: undefined, dev: true })).toBe(
      true
    );
    expect(isSupporterSellingEnabledFor({ platform: 'ios', hide: undefined, dev: false })).toBe(
      false
    );
    expect(isSupporterSellingEnabledFor({ platform: 'ios', hide: undefined })).toBe(false);
  });

  it('only the exact string "1" hides the purchases', () => {
    expect(isSupporterSellingEnabledFor({ platform: 'android', hide: '1' })).toBe(false);
    for (const hide of ['0', 'true', ' 1', '', undefined]) {
      expect(isSupporterSellingEnabledFor({ platform: 'android', hide })).toBe(true);
    }
  });
});

describe('the kill switch is read in one place', () => {
  it('eas.json, app.json and package.json never mention it', () => {
    for (const file of ['eas.json', 'app.json', 'package.json']) {
      expect(fs.readFileSync(path.join(root, file), 'utf8')).not.toContain(FLAG);
    }
  });

  it('only utils/supporter/supporterAvailability.ts reads it among the source files', () => {
    const SKIP_DIRS = new Set(['node_modules', '.git', '__tests__', 'android', 'ios', 'dist']);
    const hits: string[] = [];

    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          if (!SKIP_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
            walk(path.join(dir, entry.name));
          }
        } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
          const file = path.join(dir, entry.name);
          if (fs.readFileSync(file, 'utf8').includes(FLAG)) {
            hits.push(path.relative(root, file));
          }
        }
      }
    };

    walk(root);

    expect(hits).toEqual(['utils/supporter/supporterAvailability.ts']);
  });
});
