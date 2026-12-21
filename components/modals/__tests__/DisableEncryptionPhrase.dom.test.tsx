/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';

import { DisableEncryptionPhrase } from '@/components/modals/DisableEncryptionPhrase';

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: { text: { primary: '#111' } },
    typography: { fontSize: { base: 16 }, fontWeight: { bold: '700' } },
  }),
}));

describe('DisableEncryptionPhrase', () => {
  it('shows the required phrase as visible text', () => {
    render(<DisableEncryptionPhrase phrase="make my data unsecure" />);

    expect(screen.getByText('make my data unsecure')).toBeTruthy();
  });
});
