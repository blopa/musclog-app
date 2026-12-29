import { fireEvent, render, screen } from '@testing-library/react';
import { Snackbar } from 'platework/src/components/Snackbar';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);

describe('Snackbar skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)(
    'preserves status and action on %s',
    (themeName) => {
      const theme = THEMES[themeName];
      mockedTheme.mockReturnValue(theme);
      const onAction = jest.fn();
      const onDismiss = jest.fn();
      const { container } = render(
        <Snackbar
          snackbar={{ id: 1, type: 'success', message: 'Saved', action: 'Undo', onAction }}
          onDismiss={onDismiss}
        />
      );
      const status = screen.getByRole('status');
      const button = screen.getByRole('button', { name: 'Undo' });

      expect(status.textContent).toContain('Saved');
      expect(container.querySelector('svg')).toBeNull();
      if (theme.skin.tones) {
        const wrapper = status.parentElement?.parentElement?.parentElement;
        expect(wrapper?.style.paddingRight).toBe(`${theme.skin.plateOffset.sm}px`);
        expect(wrapper?.style.paddingBottom).toBe(`${theme.skin.plateOffset.sm}px`);
        const normalize = (color: string) => {
          const element = document.createElement('div');
          element.style.color = color;
          return element.style.color;
        };

        expect(status.parentElement?.style.backgroundColor).toBe(
          normalize(theme.skin.tones.yellow.fill)
        );
        expect(status.parentElement?.getAttribute('style')).toContain(
          `${theme.skin.outline.regular}px`
        );
        expect(status.parentElement?.style.borderTopColor).toBe('rgba(0,0,0,1.00)');
        expect(wrapper?.firstElementChild).not.toBe(status.parentElement?.parentElement);
        expect(screen.getByText('Saved').style.color).toBe(normalize(theme.skin.tones.yellow.ink));
        expect(screen.getByText('Undo').getAttribute('style')).toContain('underline');
      }

      fireEvent.click(button);
      expect(onAction).toHaveBeenCalledTimes(1);
      expect(onDismiss).toHaveBeenCalledWith(1);
    }
  );
});
