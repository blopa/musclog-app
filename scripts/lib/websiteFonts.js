/* eslint-disable no-undef */
const path = require('path');

const FONTS_DIR = path.join(__dirname, '..', '..', 'assets', 'fonts');

function font(directory, file, family) {
  return { family, file: path.join(FONTS_DIR, directory, file) };
}

const LATIN = {
  bold: font('manrope', 'Manrope-ExtraBold.ttf', 'Manrope ExtraBold'),
  regular: font('manrope', 'Manrope-SemiBold.ttf', 'Manrope SemiBold'),
};

const SIMPLIFIED_CHINESE = {
  bold: font('noto-sans-sc', 'MusclogCJK-ExtraBold.ttf', 'Musclog CJK ExtraBold'),
  regular: font('noto-sans-sc', 'MusclogCJK-SemiBold.ttf', 'Musclog CJK SemiBold'),
};

const websiteFonts = (language) => (language === 'zh-CN' ? SIMPLIFIED_CHINESE : LATIN);

const ALL_WEBSITE_FONTS = [LATIN, SIMPLIFIED_CHINESE].flatMap(Object.values);

module.exports = { ALL_WEBSITE_FONTS, websiteFonts };
