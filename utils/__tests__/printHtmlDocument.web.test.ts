/**
 * @jest-environment jsdom
 */

import { printHtmlDocument } from '@/utils/printHtmlDocument.web';

function fakeFrameWindow() {
  const listeners = new Map<string, () => void>();

  return {
    focus: jest.fn(),
    print: jest.fn(),
    addEventListener: jest.fn((type: string, listener: () => void) => {
      listeners.set(type, listener);
    }),
    fire: (type: string) => listeners.get(type)?.(),
  };
}

describe('printHtmlDocument (web)', () => {
  const originalPrint = window.print;

  beforeEach(() => {
    window.print = jest.fn();
  });

  afterEach(() => {
    window.print = originalPrint;
    document.body.innerHTML = '';
    jest.restoreAllMocks();
  });

  it('prints the given document from a hidden frame and never the open page', async () => {
    const frameWindow = fakeFrameWindow();
    jest
      .spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get')
      .mockReturnValue(frameWindow as unknown as Window);

    const printing = printHtmlDocument('<html><body>report</body></html>');
    const frame = document.querySelector('iframe') as HTMLIFrameElement;

    expect(frame.srcdoc).toBe('<html><body>report</body></html>');
    expect(frame.getAttribute('aria-hidden')).toBe('true');

    frame.dispatchEvent(new Event('load'));
    await printing;

    expect(frameWindow.print).toHaveBeenCalledTimes(1);
    expect(window.print).not.toHaveBeenCalled();
  });

  it('removes the frame once printing is over', async () => {
    const frameWindow = fakeFrameWindow();
    jest
      .spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get')
      .mockReturnValue(frameWindow as unknown as Window);

    const printing = printHtmlDocument('<p>report</p>');
    document.querySelector('iframe')!.dispatchEvent(new Event('load'));
    await printing;
    expect(document.querySelector('iframe')).not.toBeNull();

    frameWindow.fire('afterprint');

    expect(document.querySelector('iframe')).toBeNull();
  });

  it('fails and cleans up when the frame has no window', async () => {
    jest.spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get').mockReturnValue(null);

    const printing = printHtmlDocument('<p>report</p>');
    document.querySelector('iframe')!.dispatchEvent(new Event('load'));

    await expect(printing).rejects.toThrow('print frame');
    expect(document.querySelector('iframe')).toBeNull();
  });
});
