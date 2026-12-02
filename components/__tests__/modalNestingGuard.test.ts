import { readFileSync } from 'fs';
import { join } from 'path';

const IOS_MODAL = readFileSync(join(__dirname, '..', 'theme', 'Modal.ios.tsx'), 'utf8');
const ZOOMABLE_MODAL = readFileSync(join(__dirname, '..', 'ZoomableImageModal.tsx'), 'utf8');

describe('iOS themed modal nesting guard', () => {
  it('hands the native modal the guarded visibility, never the raw prop', () => {
    expect(IOS_MODAL).toContain('useNestedModalGuard(visible)');
    expect(IOS_MODAL).toContain('visible={presented}');
    expect(IOS_MODAL).not.toContain('visible={visible}');
  });

  it('hands the native modal the watchdog handler, so a dropped presentation is seen', () => {
    expect(IOS_MODAL).toContain('useModalPresentationWatchdog(presented, onShow)');
    expect(IOS_MODAL).toContain('onShow={handleShow}');
    expect(IOS_MODAL).not.toContain('onShow={onShow}');
  });

  it('watches the zoomable image modal, which uses the native modal directly', () => {
    expect(ZOOMABLE_MODAL).toContain('useModalPresentationWatchdog(visible)');
    expect(ZOOMABLE_MODAL).toContain('onShow={handleShow}');
  });

  it('lets nested modals find their parent through the context', () => {
    const provider = IOS_MODAL.indexOf('<NestedModalContext.Provider value={tracker}>');

    expect(provider).toBeGreaterThan(-1);
    expect(IOS_MODAL.indexOf('{children}')).toBeGreaterThan(provider);
  });
});
