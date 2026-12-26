import { render } from '@testing-library/react';

import { SmartCameraFrame } from '@/components/SmartCameraFrame';

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    aspectRatio: { portrait: 0.8 },
    borderWidth: { thin: 1 },
    colors: {
      accent: { primary: '#0f0', primary40: '#0f0' },
      background: { scrim40: '#000' },
      opacity: { zero: 0, subtle: 0.1 },
      overlay: { alwaysWhite20: '#fff' },
      text: { alwaysWhite: '#fff' },
    },
  }),
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));

describe('SmartCameraFrame', () => {
  it.each(['portrait', 'barcode'] as const)(
    'gives up height in the %s form when the hint under it wraps',
    (variant) => {
      const { container } = render(<SmartCameraFrame variant={variant} />);

      expect(getComputedStyle(container.firstElementChild!).flexShrink).toBe('1');
    }
  );
});
