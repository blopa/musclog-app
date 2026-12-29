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
    expect(IOS_MODAL).toContain('useModalPresentationWatchdog(presented, onShow, modalOrigin)');
    expect(IOS_MODAL).toContain('onShow={handleShow}');
    expect(IOS_MODAL).not.toContain('onShow={onShow}');
  });

  it('guards the zoomable image modal by building it on the themed modal', () => {
    expect(ZOOMABLE_MODAL).toContain("from '@/components/theme/Modal'");
    expect(ZOOMABLE_MODAL).not.toMatch(/import\s*\{[^}]*\bModal\b[^}]*\}\s*from\s*'react-native'/);
  });

  it('lets nested modals find their parent through the context', () => {
    const provider = IOS_MODAL.indexOf('<NestedModalContext.Provider value={tracker}>');

    expect(provider).toBeGreaterThan(-1);
    expect(IOS_MODAL.indexOf('{children}')).toBeGreaterThan(provider);
  });
});
