// Copy the real website's small static asset set into the isolated preview
// export instead of shipping the entire production marketing website.
const fs = require('node:fs');
const path = require('node:path');
const root = path.dirname(require.resolve('../package.json'));

for (const item of ['images/loggy', 'fonts/rubik/Rubik-ExtraBoldItalic.ttf']) {
  const from = path.join(root, 'public', item);
  const to = path.join(root, '.rnstorybook', 'public', item);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true, force: true });
}
