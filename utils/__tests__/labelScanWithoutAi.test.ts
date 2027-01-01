import { offersLabelScanWithoutAi } from '@/utils/whatsNew/labelScanWithoutAi';

jest.mock('@/utils/liveLabelSupport', () => ({ isLiveLabelSupported: true }));

const READY = {
  hasCamera: true,
  trackingFocus: 'both' as const,
  hasAi: false,
  canReadText: true,
};

describe('offersLabelScanWithoutAi', () => {
  it('offers label scan without AI when the reader is installed', () => {
    expect(offersLabelScanWithoutAi(READY)).toBe(true);
  });

  it('does not offer it while the text reader is not installed', () => {
    expect(offersLabelScanWithoutAi({ ...READY, canReadText: false })).toBe(false);
  });

  it('does not offer it when AI is already configured', () => {
    expect(offersLabelScanWithoutAi({ ...READY, hasAi: true })).toBe(false);
  });

  it('does not offer it without a camera or when the focus ignores nutrition', () => {
    expect(offersLabelScanWithoutAi({ ...READY, hasCamera: false })).toBe(false);
    expect(offersLabelScanWithoutAi({ ...READY, trackingFocus: 'workout' })).toBe(false);
  });
});
