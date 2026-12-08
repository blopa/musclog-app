/**
 * @jest-environment jsdom
 */

import { renderHook } from '@testing-library/react';
import { act, Children } from 'react';

import { LoggyCameo } from '@/components/LoggyCameo';

jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  ZoomIn: { duration: () => 'zoomIn' },
  FadeOut: { duration: () => 'fadeOut' },
}));
let mockShowLoggy = true;
jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: 'LoggyPose',
  useLoggyVisible: () => mockShowLoggy,
}));

function renderCameo(props: Parameters<typeof LoggyCameo>[0] = {}) {
  return renderHook(() => LoggyCameo(props));
}

const shownCount = (result: { current: ReturnType<typeof LoggyCameo> }) =>
  Children.toArray(result.current?.props.children).length;

describe('LoggyCameo', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    mockShowLoggy = true;
  });

  it('leaves only the confetti, and no timer, when Loggy is turned off', () => {
    mockShowLoggy = false;
    const { result } = renderCameo();

    expect(result.current).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('shows Loggy at once and takes him away after a few seconds', () => {
    const { result } = renderCameo();
    expect(shownCount(result)).toBe(1);

    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(shownCount(result)).toBe(1);

    act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(shownCount(result)).toBe(0);
  });

  it('celebrates by default and takes the pose and height it is given', () => {
    const { result } = renderCameo();
    const [defaultCameo] = Children.toArray(result.current!.props.children) as any[];
    const [backdrop, loggy] = Children.toArray(defaultCameo.props.children) as any[];
    expect(backdrop.props.children.props.size).toBe(270);
    expect(loggy.props.children.props).toMatchObject({ pose: 'celebrating', height: 200 });

    const { result: custom } = renderCameo({ pose: 'wave', height: 120 });
    const [customCameo] = Children.toArray(custom.current!.props.children) as any[];
    const [customBackdrop, customLoggy] = Children.toArray(customCameo.props.children) as any[];
    expect(customBackdrop.props.children.props.size).toBe(162);
    expect(customLoggy.props.children.props).toMatchObject({ pose: 'wave', height: 120 });
  });

  it('draws Loggy after his backdrop in a positioned View, so web paints him on top', () => {
    const { result } = renderCameo();
    const [cameo] = Children.toArray(result.current!.props.children) as any[];
    const [backdrop, loggy] = Children.toArray(cameo.props.children) as any[];

    expect(backdrop.props.style.position).toBe('absolute');
    expect(loggy.props.style.position).toBe('relative');
    expect(loggy.props.children.type).toBe('LoggyPose');
  });

  it('stands in the upper middle, clear of the bottom edge where tab bars and Save buttons live', () => {
    const { result } = renderCameo({ height: 200 });
    const [cameo] = Children.toArray(result.current!.props.children) as any[];

    expect(cameo.props.style).toMatchObject({ top: '40%', marginTop: -100 });
    expect(cameo.props.style).not.toHaveProperty('bottom');
  });

  it('never blocks a touch: the whole overlay ignores pointer events', () => {
    const { result } = renderCameo();

    expect(result.current!.props.pointerEvents).toBe('none');
  });

  it('clears its timer when the screen leaves first', () => {
    const { unmount } = renderCameo();
    unmount();

    expect(() => jest.advanceTimersByTime(5000)).not.toThrow();
    expect(jest.getTimerCount()).toBe(0);
  });
});
