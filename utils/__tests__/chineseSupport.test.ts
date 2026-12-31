import fs from 'node:fs';
import path from 'node:path';

import { longestWord } from 'platework/src/utils/fitText';

const ROOT = path.join(__dirname, '../..');
describe('Simplified Chinese support', () => {
  it('measures unspaced Chinese one character at a time and keeps Latin words whole', () => {
    expect(longestWord('记录训练和营养')).toHaveLength(1);
    expect(longestWord('扫描 Nutri-Score 条码')).toBe('Nutri-Score');
  });

  it.each(['SemiBold', 'ExtraBold'])(
    'draws every character the PDFs and preview image use in %s',
    (style) => {
      const fontkit = require('fontkit');
      const font = fontkit.openSync(
        path.join(ROOT, `assets/fonts/noto-sans-sc/MusclogCJK-${style}.ttf`)
      );
      const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
      const drawn = JSON.stringify([
        read('lang/locales/zh-cn/website.json').website.seo.image,
        read('lang/locales/zh-cn/websitePrograms.json').websitePrograms.detail,
        read('data/exercisesZhCn.json'),
        read('data/workoutTemplatesZhCn.json'),
      ]);
      const missing = new Set(
        Array.from(drawn).filter(
          (char) => char.charCodeAt(0) > 0x7f && !font.hasGlyphForCodePoint(char.codePointAt(0))
        )
      );
      expect([...missing]).toEqual([]);
    }
  );
});
