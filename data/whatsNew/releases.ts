import { parseWhatsNewRelease } from '@/utils/whatsNew/schema';
import { compareVersions } from '@/utils/whatsNew/version';

import v2_15_2 from './2.15.2.json';
import v2_16_0 from './2.16.0.json';
import v2_17_5 from './2.17.5.json';
import v2_18_0 from './2.18.0.json';
import v2_18_15 from './2.18.15.json';
import v2_19_0 from './2.19.0.json';
import v2_20_2 from './2.20.2.json';
import v2_20_16 from './2.20.16.json';
import v2_20_19 from './2.20.19.json';
import v2_22_2 from './2.22.2.json';
import v2_22_18 from './2.22.18.json';
import v2_23_11 from './2.23.11.json';
import v2_24_2 from './2.24.2.json';
import v2_24_10 from './2.24.10.json';
import v2_24_11 from './2.24.11.json';
import v2_25_0 from './2.25.0.json';

// Metro needs explicit imports. The registry test checks these against the directory.
export const WHATS_NEW_RELEASE_FILES = {
  '2.15.2.json': v2_15_2,
  '2.16.0.json': v2_16_0,
  '2.17.5.json': v2_17_5,
  '2.18.0.json': v2_18_0,
  '2.18.15.json': v2_18_15,
  '2.19.0.json': v2_19_0,
  '2.20.2.json': v2_20_2,
  '2.20.16.json': v2_20_16,
  '2.20.19.json': v2_20_19,
  '2.22.2.json': v2_22_2,
  '2.22.18.json': v2_22_18,
  '2.23.11.json': v2_23_11,
  '2.24.2.json': v2_24_2,
  '2.24.10.json': v2_24_10,
  '2.24.11.json': v2_24_11,
  '2.25.0.json': v2_25_0,
};
export const whatsNewReleases = Object.entries(WHATS_NEW_RELEASE_FILES)
  .flatMap(([fileName, raw]) => {
    const { release, issues } = parseWhatsNewRelease(raw, fileName);
    if (__DEV__ && issues.length) {
      console.warn('[WhatsNew]', issues.join('\n'));
    }

    return release ? [release] : [];
  })
  .sort((a, b) => compareVersions(a.version, b.version));
