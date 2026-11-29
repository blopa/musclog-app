import { loadFont } from '@remotion/google-fonts/Manrope';

// Manrope is the face of the Play listing screenshots and the banner.
export const { fontFamily: FONT } = loadFont('normal', {
  weights: ['500', '600', '700', '800'],
  subsets: ['latin'],
});

// kinetic-depth, the app's default dark theme (theme.registry.js).
export const C = {
  base: '#0a0a0a',
  card: '#131313',
  tint: '#181818',
  text: '#efefef',
  textSecondary: '#9a9a9a',
  brand: '#34d399',
  brandVivid: '#10b981',
  brandBright: '#6ee7b7',
  brandPale: '#a7f3d0',
  brandSurface: '#064e3b',
  hairline: 'rgba(239, 239, 239, 0.12)',
};

export const FPS = 30;
// The music runs at 120 BPM, so a bar is exactly two seconds.
export const BAR = 60;
