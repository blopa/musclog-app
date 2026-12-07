/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';

import { LoadableContent } from '@/components/LoadableContent';

const view = (isLoading: boolean, content: string[] | null) =>
  render(
    <LoadableContent
      isLoading={isLoading}
      loading={<p>loading</p>}
      content={content}
      empty={<p>empty</p>}
    >
      {(items) => <p>{items.join(',')}</p>}
    </LoadableContent>
  );

const shown = () => ['loading', 'empty', 'a,b'].filter((text) => screen.queryByText(text));

describe('LoadableContent', () => {
  it('shows only the loading state while loading, even with content', () => {
    view(true, ['a', 'b']);

    expect(shown()).toEqual(['loading']);
  });

  it('shows only the empty state without content', () => {
    view(false, null);

    expect(shown()).toEqual(['empty']);
  });

  it('hands the content to its child once it is there', () => {
    view(false, ['a', 'b']);

    expect(shown()).toEqual(['a,b']);
  });
});
