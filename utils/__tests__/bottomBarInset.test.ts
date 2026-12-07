import { bottomBarHeight, newBottomBarId, showBottomBar } from '@/utils/bottomBarInset';

describe('bottomBarInset', () => {
  it('reports the focused bar and nothing once it is hidden', () => {
    const id = newBottomBarId();
    const hide = showBottomBar(id, 72);

    expect(bottomBarHeight()).toBe(72);

    hide();

    expect(bottomBarHeight()).toBe(0);
  });

  it('keeps the other bar when one of two is hidden', () => {
    const hideFirst = showBottomBar(newBottomBarId(), 72);
    const hideSecond = showBottomBar(newBottomBarId(), 80);

    hideSecond();
    expect(bottomBarHeight()).toBe(72);

    hideFirst();
    expect(bottomBarHeight()).toBe(0);
  });

  it('ignores a second hide of the same bar', () => {
    const hideStale = showBottomBar(newBottomBarId(), 64);
    hideStale();
    const hideCurrent = showBottomBar(newBottomBarId(), 70);

    hideStale();

    expect(bottomBarHeight()).toBe(70);
    hideCurrent();
  });
});
