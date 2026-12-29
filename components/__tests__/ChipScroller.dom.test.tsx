/**
 * @jest-environment jsdom
 */
import { act, render, screen } from '@testing-library/react';

import { ChipScroller } from '@/components/ChipScroller';

const mockScrollTo = jest.fn();
const mockLayouts: ((event: unknown) => void)[] = [];

jest.mock('react-native', () => {
  const React = jest.requireActual<typeof import('react')>('react');

  return {
    ...jest.requireActual('react-native'),
    View: ({ children, onLayout }: any) => {
      if (onLayout) {
        mockLayouts.push(onLayout);
      }

      return React.createElement('div', null, children);
    },
  };
});

jest.mock('react-native-gesture-handler', () => {
  const React = jest.requireActual<typeof import('react')>('react');

  return {
    ScrollView: React.forwardRef(({ children, onLayout, onContentSizeChange }: any, ref) => {
      React.useImperativeHandle(ref, () => ({ scrollTo: mockScrollTo }));
      React.useEffect(() => {
        onLayout({ nativeEvent: { layout: { width: 200 } } });
        onContentSizeChange(500);
      }, []);

      return React.createElement('div', null, children);
    }),
  };
});

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ testID }: any) => <span data-testid={testID} />,
}));

jest.mock('platework/src/context/SurfaceColorContext', () => ({
  useSurfaceColor: () => '#000000',
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ spacing: { gap: { sm: 8 } } }) }));
jest.mock('@/theme', () => ({ addOpacityToHex: (color: string) => color }));

function Option({ label }: { label: string; selected?: boolean }) {
  return <span>{label}</span>;
}

const layoutAt = (index: number, x: number) =>
  act(() => mockLayouts.at(index)!({ nativeEvent: { layout: { x, width: 60 } } }));

beforeEach(() => {
  mockScrollTo.mockClear();
  mockLayouts.length = 0;
});

describe('ChipScroller', () => {
  it('scrolls a selected option that starts out of view into view', () => {
    render(
      <ChipScroller fadeTestID="fade">
        <Option label="10" />
        <Option label="25" selected />
      </ChipScroller>
    );

    layoutAt(-1, 300);

    expect(mockScrollTo).toHaveBeenCalledWith({ x: 200, animated: false });
    expect(screen.getByTestId('fade')).toBeTruthy();
  });

  it('stays at the start when the selected option already fits', () => {
    render(
      <ChipScroller>
        <Option label="10" selected />
        {null}
        <Option label="25" />
      </ChipScroller>
    );

    layoutAt(-2, 0);

    expect(mockScrollTo).not.toHaveBeenCalled();
    expect(screen.getByText('25')).toBeTruthy();
  });
});
