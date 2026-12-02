import { act, renderHook } from '@testing-library/react';

import { useImageFailed } from '../useImageFailed';

describe('useImageFailed', () => {
  it('starts not failed', () => {
    const { result } = renderHook(() => useImageFailed('https://example.com/a.jpg'));

    expect(result.current.failed).toBe(false);
  });

  it('is failed after onError for the current uri', () => {
    const { result } = renderHook(() => useImageFailed('https://example.com/a.jpg'));

    act(() => {
      result.current.onError();
    });

    expect(result.current.failed).toBe(true);
  });

  it('is not failed again when a different uri is passed', () => {
    const { result, rerender } = renderHook(({ uri }: { uri: string }) => useImageFailed(uri), {
      initialProps: { uri: 'https://example.com/a.jpg' },
    });

    act(() => {
      result.current.onError();
    });
    rerender({ uri: 'https://example.com/b.jpg' });

    expect(result.current.failed).toBe(false);
  });

  it('stays failed when the failed uri comes back, since only its own error counts', () => {
    const { result, rerender } = renderHook(({ uri }: { uri: string }) => useImageFailed(uri), {
      initialProps: { uri: 'https://example.com/a.jpg' },
    });

    act(() => {
      result.current.onError();
    });
    rerender({ uri: 'https://example.com/b.jpg' });
    rerender({ uri: 'https://example.com/a.jpg' });

    expect(result.current.failed).toBe(true);
  });

  it('is never failed for an undefined, null or empty uri', () => {
    for (const uri of [undefined, null, '']) {
      const { result } = renderHook(() => useImageFailed(uri));

      act(() => {
        result.current.onError();
      });

      expect(result.current.failed).toBe(false);
    }
  });
});
