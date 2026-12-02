import { readFileSync } from 'fs';
import { join } from 'path';

const IOS_MODAL = readFileSync(join(__dirname, '..', 'theme', 'Modal.ios.tsx'), 'utf8');

describe('iOS themed modal nesting guard', () => {
  it('hands the native modal the guarded visibility, never the raw prop', () => {
    expect(IOS_MODAL).toContain('useNestedModalGuard(visible)');
    expect(IOS_MODAL).toContain('visible={presented}');
    expect(IOS_MODAL).not.toContain('visible={visible}');
  });

  it('lets nested modals find their parent through the context', () => {
    const provider = IOS_MODAL.indexOf('<NestedModalContext.Provider value={tracker}>');

    expect(provider).toBeGreaterThan(-1);
    expect(IOS_MODAL.indexOf('{children}')).toBeGreaterThan(provider);
  });
});
