/** @jest-environment jsdom */
import { act, render } from '@testing-library/react';
import { createRef } from 'react';
import { Text } from 'react-native';

import { PagerView } from '@/components/PagerView/PagerView.web';
import type { PagerViewRef } from '@/components/PagerView/types';

describe('PagerView web', () => {
  it('makes only the current page focusable and visible to assistive technology', () => {
    const ref = createRef<PagerViewRef>();
    const { getByText } = render(
      <PagerView ref={ref}>
        <Text>first page</Text>
        <Text>second page</Text>
      </PagerView>
    );

    const firstWrapper = getByText('first page').parentElement as HTMLElement;
    const secondWrapper = getByText('second page').parentElement as HTMLElement;

    expect(firstWrapper.hasAttribute('inert')).toBe(false);
    expect(firstWrapper.hasAttribute('aria-hidden')).toBe(false);
    expect(secondWrapper.hasAttribute('inert')).toBe(true);
    expect(secondWrapper.getAttribute('aria-hidden')).toBe('true');

    act(() => {
      ref.current?.setPage(1);
    });

    expect(firstWrapper.hasAttribute('inert')).toBe(true);
    expect(firstWrapper.getAttribute('aria-hidden')).toBe('true');
    expect(secondWrapper.hasAttribute('inert')).toBe(false);
    expect(secondWrapper.hasAttribute('aria-hidden')).toBe(false);
  });
});
