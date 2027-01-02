import { buildWhatsNewContext, type WhatsNewFacts } from '@/utils/whatsNew/buildContext';

let mockLiveSupported = true;
let mockRequired = true;
let mockDownloadable = true;

jest.mock('@/utils/liveLabelSupport', () => ({
  get isLiveLabelSupported() {
    return mockLiveSupported;
  },
}));
jest.mock('@/services/textReader', () => ({
  get isTextReaderRequired() {
    return mockRequired;
  },
  get isTextReaderDownloadable() {
    return mockDownloadable;
  },
}));
jest.mock('@/services/cloud/cloudAvailability', () => ({ isCloudAvailable: () => true }));
jest.mock('@/utils/premium/premiumUiFlag', () => ({ isPremiumUiEnabled: () => true }));
jest.mock('@/utils/supporter/supporterAvailability', () => ({
  isSupporterSellingEnabled: () => true,
}));

const KNOWN: WhatsNewFacts = {
  cycleTracking: true,
  onDeviceAiPossible: true,
  trackingFocus: 'both',
  hidesIntake: false,
  hasAi: false,
  canReadText: true,
  hasCamera: true,
};

beforeEach(() => {
  mockLiveSupported = true;
  mockRequired = true;
  mockDownloadable = true;
});

describe('buildWhatsNewContext', () => {
  it('turns every condition on when every fact is known and true', () => {
    expect(buildWhatsNewContext(KNOWN)).toEqual({
      cycleTracking: true,
      premium: true,
      onDeviceAiPossible: true,
      supporter: true,
      dietBalance: true,
      trainingBalance: true,
      cloud: true,
      labelScanWithoutAi: true,
      labelReaderMissing: false,
    });
  });

  it('offers label reader when the phone needs one and has none', () => {
    expect(buildWhatsNewContext({ ...KNOWN, canReadText: false }).labelReaderMissing).toBe(true);
  });

  it('does not offer label reader where the phone reads labels without one', () => {
    mockRequired = false;
    expect(buildWhatsNewContext({ ...KNOWN, canReadText: false }).labelReaderMissing).toBe(false);
  });

  it('does not offer label reader without a camera or for a workout-only focus', () => {
    expect(
      buildWhatsNewContext({ ...KNOWN, canReadText: false, hasCamera: false }).labelReaderMissing
    ).toBe(false);
    expect(
      buildWhatsNewContext({ ...KNOWN, canReadText: false, trackingFocus: 'workout' })
        .labelReaderMissing
    ).toBe(false);
  });

  it('offers label scan without AI when the reader is installed', () => {
    expect(buildWhatsNewContext(KNOWN).labelScanWithoutAi).toBe(true);
  });

  it('does not offer label scan while the text reader is not installed', () => {
    expect(buildWhatsNewContext({ ...KNOWN, canReadText: false }).labelScanWithoutAi).toBe(false);
  });

  it('does not offer label scan when AI is already configured', () => {
    expect(buildWhatsNewContext({ ...KNOWN, hasAi: true }).labelScanWithoutAi).toBe(false);
  });

  it('does not offer label scan where the phone cannot read one live', () => {
    mockLiveSupported = false;

    expect(buildWhatsNewContext(KNOWN).labelScanWithoutAi).toBe(false);
  });

  it('does not offer label scan without a camera or for a workout-only focus', () => {
    expect(buildWhatsNewContext({ ...KNOWN, hasCamera: false }).labelScanWithoutAi).toBe(false);
    expect(buildWhatsNewContext({ ...KNOWN, trackingFocus: 'workout' }).labelScanWithoutAi).toBe(
      false
    );
  });

  it('turns the diet balance off while intuitive eating hides intake', () => {
    expect(buildWhatsNewContext({ ...KNOWN, hidesIntake: true }).dietBalance).toBe(false);
  });

  it('turns both balances off when the tracking focus cannot be read', () => {
    const context = buildWhatsNewContext({ ...KNOWN, trackingFocus: null });

    expect(context).toMatchObject({
      dietBalance: false,
      trainingBalance: false,
      labelScanWithoutAi: false,
      labelReaderMissing: false,
    });
  });

  it('turns the diet balance off when the intake setting cannot be read', () => {
    expect(buildWhatsNewContext({ ...KNOWN, hidesIntake: null }).dietBalance).toBe(false);
  });

  it('turns label scan off when the AI setup cannot be read', () => {
    expect(buildWhatsNewContext({ ...KNOWN, hasAi: null }).labelScanWithoutAi).toBe(false);
  });

  it('turns label scan and label reader off when the text reader state cannot be read', () => {
    expect(buildWhatsNewContext({ ...KNOWN, canReadText: null })).toMatchObject({
      labelScanWithoutAi: false,
      labelReaderMissing: false,
    });
  });

  it('keeps the facts that were read when another is unknown', () => {
    expect(buildWhatsNewContext({ ...KNOWN, hasAi: null })).toMatchObject({
      cycleTracking: true,
      onDeviceAiPossible: true,
      dietBalance: true,
      trainingBalance: true,
    });
  });
});
