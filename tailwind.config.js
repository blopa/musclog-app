const platework = require('platework/tailwind-preset');

/**
 * Tailwind Configuration for NativeWind
 *
 * NativeWind compiles styles at build time, so a Tailwind class cannot pick among
 * named palettes on its own. Every themed colour below therefore resolves to a
 * CSS custom property. The colours, radii and default variables come from the
 * `platework` preset; `ThemeProvider` overrides the variables with the selected
 * named palette at runtime and uses NativeWind's binary scheme only for `dark:`
 * variants.
 *
 * So both of these follow the active theme, and either is fine to use:
 *
 *   <View className="bg-bg-card" />
 *   <View style={{ backgroundColor: theme.colors.background.card }} />   // useTheme()
 *
 * Colours outside this map (status hues, gradients, washes) are only available
 * through `useTheme()`/`useThemeContext()`.
 */

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './App.{js,ts,tsx}',
    './app/**/*.{js,ts,tsx}',
    './components/**/*.{js,ts,tsx}',
    platework.contentPath,
    ...(process.env.STORYBOOK_ENABLED === 'true' ? ['./.rnstorybook/**/*.{ts,tsx}'] : []),
  ],
  presets: [require('nativewind/preset'), platework],
  theme: {
    extend: {
      animation: {
        'spin-slow': 'spin-slow 2s linear infinite',
      },
      keyframes: {
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
      },
    },
  },
};
