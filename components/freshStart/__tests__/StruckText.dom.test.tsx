/**
 * @jest-environment jsdom
 */

import { render } from '@testing-library/react';

import { StruckText } from '@/components/freshStart/StruckText';

describe('StruckText', () => {
  it('speaks only the unstruck words', () => {
    const { getByLabelText } = render(<StruckText text="New year, ~~new~~ better me" />);

    expect(getByLabelText('New year, better me')).toBeTruthy();
  });

  it('strikes the marked segment and leaves the rest alone', () => {
    const { container } = render(<StruckText text="New year, ~~new~~ better me" />);
    const root = container.firstElementChild as HTMLElement;
    const nested = Array.from(root.querySelectorAll('*')).filter(
      (node) => node.children.length === 0 && node.textContent === 'new'
    );

    expect(nested).toHaveLength(1);
    expect(container.textContent).toBe('New year, new better me');
  });
});
