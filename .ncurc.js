// npm-check-updates config, read by `npm run bump` and `npm run bump-any`.
//
// These packages are held back because their next version breaks the build or the tests. Why, for
// each one, is in docs/FIXES.md → "Dependency versions held back". A rejected package gets no
// updates at all, patches included, so remove its name here (and its row there) once the work its
// new version needs is done.
module.exports = {
  reject: [
    'convert',
    'jest-environment-jsdom',
    'pdfkit',
    'react-native-purchases',
    'react-native-vision-camera',
    'victory-native',
  ],
};
