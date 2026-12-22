const FRAME_CLEANUP_FALLBACK_MS = 5 * 60 * 1000;

export function printHtmlDocument(html: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    Object.assign(frame.style, {
      position: 'fixed',
      right: '0',
      bottom: '0',
      width: '0',
      height: '0',
      border: '0',
    });

    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const remove = () => {
      clearTimeout(fallbackTimer);
      frame.remove();
    };

    frame.addEventListener('load', () => {
      const frameWindow = frame.contentWindow;
      if (!frameWindow) {
        remove();
        reject(new Error('The print frame has no window'));

        return;
      }

      frameWindow.addEventListener('afterprint', remove);
      fallbackTimer = setTimeout(remove, FRAME_CLEANUP_FALLBACK_MS);
      frameWindow.focus();
      frameWindow.print();
      resolve();
    });

    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}
