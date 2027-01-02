import { act, render, screen } from '@testing-library/react';
import { type ReactElement, use, useEffect } from 'react';

import { BarBelowContext } from '@/components/navigation/BarBelowContext';
import { ScreenFocusContext } from '@/components/navigation/ScreenFocusContext';

import {
  PRELOAD_DELAY_MS,
  PRELOAD_GAP_MS,
  renderTabScreenLayout,
  renderTabsLayout,
  TabKeepAliveProvider,
  usePreloadTabs,
} from '@/components/navigation/TabKeepAlive';
import { showBottomBar } from '@/utils/bottomBarInset';
import { setDayStartMinutes } from '@/utils/foodClock';

const mockPreload = jest.fn();
const mockSettings = { appLockScopes: [] as string[], appLockScopesPending: false };
let mockFocused = 'index';

jest.mock('expo-device', () => ({ totalMemory: 8e9 }));

jest.mock('expo-router', () => {
  const { createContext, use } = jest.requireActual('react');
  const MockRoute = createContext('index');

  return {
    MockRoute,
    useIsFocused: () => use(MockRoute) === mockFocused,
    useNavigation: () => ({ preload: mockPreload }),
  };
});

jest.mock('@/context/ThemeContext', () => ({
  ThemeFreeze: ({ children }: { children: ReactElement }) => children,
}));

jest.mock('@/hooks/useNavigationItems', () => ({
  useNavigationItems: () => ({ rawSlots: { 1: 'workouts', 2: 'food', 3: 'coach' } }),
}));

jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));

const { MockRoute } = jest.requireMock('expo-router');

let homeRenders = 0;

function Home() {
  homeRenders++;
  usePreloadTabs();
  return <span>home content</span>;
}

function Tab({ name, children }: { name: string; children: ReactElement }) {
  return <MockRoute value={name}>{renderTabScreenLayout({ route: { name }, children })}</MockRoute>;
}

function Tabs() {
  return (
    <TabKeepAliveProvider>
      <Tab name="index">
        <Home />
      </Tab>
      <Tab name="workout/workouts">
        <span>workouts content</span>
      </Tab>
      <Tab name="nutrition/food">
        <span>food content</span>
      </Tab>
    </TabKeepAliveProvider>
  );
}

const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms + 1));

describe('TabKeepAlive preloading', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockFocused = 'index';
    mockSettings.appLockScopes = [];
    mockSettings.appLockScopesPending = false;
    mockPreload.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('mounts Workouts and then Food behind Home, one at a time', () => {
    render(<Tabs />);
    expect(screen.queryByText('workouts content')).toBeNull();

    advance(PRELOAD_DELAY_MS);
    expect(mockPreload.mock.calls).toEqual([['workout/workouts']]);
    expect(screen.getByText('workouts content')).toBeTruthy();
    expect(screen.queryByText('food content')).toBeNull();

    advance(PRELOAD_GAP_MS);
    expect(mockPreload.mock.calls).toEqual([['workout/workouts'], ['nutrition/food']]);
    expect(screen.getByText('food content')).toBeTruthy();
    expect(screen.getByText('home content')).toBeTruthy();
  });

  it('does not re-render the screen that preloads when the kept tabs change', () => {
    render(<Tabs />);
    const before = homeRenders;

    advance(PRELOAD_DELAY_MS + PRELOAD_GAP_MS);

    expect(screen.getByText('food content')).toBeTruthy();
    expect(homeRenders).toBe(before);
  });

  it('leaves a locked area unmounted', () => {
    mockSettings.appLockScopes = ['nutrition'];
    render(<Tabs />);

    advance(PRELOAD_DELAY_MS + PRELOAD_GAP_MS);

    expect(mockPreload.mock.calls).toEqual([['workout/workouts']]);
    expect(screen.queryByText('food content')).toBeNull();
  });

  it('waits until the lock settings are known', () => {
    mockSettings.appLockScopesPending = true;
    render(<Tabs />);

    advance(PRELOAD_DELAY_MS + PRELOAD_GAP_MS);

    expect(mockPreload).not.toHaveBeenCalled();
  });
});

describe('TabKeepAlive screen focus', () => {
  function Focus({ name }: { name: string }) {
    return <span>{`${name} ${use(ScreenFocusContext) ? 'showing' : 'hidden'}`}</span>;
  }

  it('tells each mounted tab whether it is the one showing', () => {
    mockFocused = 'index';
    const tree = () => (
      <TabKeepAliveProvider>
        <Tab name="index">
          <Focus name="index" />
        </Tab>
        <Tab name="nutrition/food">
          <Focus name="food" />
        </Tab>
      </TabKeepAliveProvider>
    );
    const view = render(tree());
    expect(screen.getByText('index showing')).toBeTruthy();

    mockFocused = 'nutrition/food';
    view.rerender(tree());

    expect(screen.getByText('index hidden')).toBeTruthy();
    expect(screen.getByText('food showing')).toBeTruthy();
  });
});

describe('TabKeepAlive bottom bar', () => {
  function Bar({ name }: { name: string }) {
    return <span>{`${name} ${use(BarBelowContext) ? 'has the bar' : 'has none'}`}</span>;
  }

  it('tells a tab whether the navigator draws a bar under it', () => {
    mockFocused = 'index';
    render(
      <TabKeepAliveProvider>
        <Tab name="index">
          <Bar name="index" />
        </Tab>
      </TabKeepAliveProvider>
    );
    mockFocused = 'progress';
    render(
      <TabKeepAliveProvider>
        <Tab name="progress">
          <Bar name="progress" />
        </Tab>
      </TabKeepAliveProvider>
    );

    expect(screen.getByText('index has the bar')).toBeTruthy();
    expect(screen.getByText('progress has none')).toBeTruthy();
  });

  it('keeps a hidden tab the same height while a tab without a bar is showing', () => {
    mockFocused = 'index';
    const tree = (showing: number) =>
      renderTabsLayout({
        state: { index: showing, routes: [{ name: 'index' }, { name: 'progress' }] },
        children: (
          <TabKeepAliveProvider>
            <Tab name="index">
              <span>home content</span>
            </Tab>
          </TabKeepAliveProvider>
        ),
      });
    const view = render(tree(0));
    act(() => {
      showBottomBar(1, 80)();
    });
    const wrapper = screen.getByText('home content').parentElement as HTMLElement;
    expect(wrapper.style.paddingBottom).toBe('0px');

    mockFocused = 'progress';
    view.rerender(tree(1));

    expect(wrapper.style.paddingBottom).toBe('80px');
  });
});

describe('TabKeepAlive and the day start', () => {
  const mounts: string[] = [];

  function Probe({ name }: { name: string }) {
    useEffect(() => {
      mounts.push(name);
    }, [name]);
    return <span>{name}</span>;
  }

  afterEach(() => act(() => setDayStartMinutes(0)));

  it.each([
    ['nutrition/food', ['nutrition/food', 'nutrition/food']],
    ['settings', ['settings']],
  ])('starts %s over only when it shows food', (name, expected) => {
    mounts.length = 0;
    mockFocused = name;
    render(
      <TabKeepAliveProvider>
        <Tab name={name}>
          <Probe name={name} />
        </Tab>
      </TabKeepAliveProvider>
    );

    act(() => setDayStartMinutes(6 * 60));

    expect(mounts).toEqual(expected);
  });
});
