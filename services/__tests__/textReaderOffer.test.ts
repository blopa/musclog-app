import { readDeviceHasCamera } from '@/components/CameraView';
import { AiService } from '@/services/AiService';
import { textReader } from '@/services/textReader';
import { handleError } from '@/utils/handleError';
import { LABEL_READER_ROUTE } from '@/utils/onboardingRoutes';

import { withTextReaderOffer } from '../textReaderOffer';

let mockDownloadable = true;

jest.mock('@/services/textReader', () => ({
  get isTextReaderDownloadable() {
    return mockDownloadable;
  },
  textReader: {
    refresh: jest.fn(async () => undefined),
    getSnapshot: jest.fn(() => true),
    hasDownloadedReader: jest.fn(() => false),
  },
}));
jest.mock('@/services/AiService', () => ({
  AiService: { getAiConfig: jest.fn(async () => null) },
}));
jest.mock('@/components/CameraView', () => ({ readDeviceHasCamera: jest.fn(() => true) }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const ROUTE = '/app/nutrition/food';
const OFFER = `${LABEL_READER_ROUTE}?nextRoute=${encodeURIComponent(ROUTE)}`;
const OFFER_WITH_AI = `${OFFER}&aiReadsPhotos=true`;

const getAiConfig = AiService.getAiConfig as jest.Mock;
const hasDownloadedReader = textReader.hasDownloadedReader as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockDownloadable = true;
  hasDownloadedReader.mockReturnValue(false);
  getAiConfig.mockResolvedValue(null);
  (readDeviceHasCamera as jest.Mock).mockReturnValue(true);
});

describe('withTextReaderOffer', () => {
  it('offers the reader even when the phone can already read labels', async () => {
    await expect(withTextReaderOffer(ROUTE, 'both')).resolves.toBe(OFFER);
  });

  it('offers the reader when the only AI is on-device without vision', async () => {
    getAiConfig.mockResolvedValue({ provider: 'on-device', vision: false });

    await expect(withTextReaderOffer(ROUTE, 'nutrition')).resolves.toBe(OFFER);
  });

  it('offers the reader with the AI note when an AI that reads photos is configured', async () => {
    getAiConfig.mockResolvedValue({ provider: 'gemini' });

    await expect(withTextReaderOffer(ROUTE, 'both')).resolves.toBe(OFFER_WITH_AI);
  });

  it('offers the reader with the AI note when the on-device AI reads photos', async () => {
    getAiConfig.mockResolvedValue({ provider: 'on-device', vision: true });

    await expect(withTextReaderOffer(ROUTE, 'both')).resolves.toBe(OFFER_WITH_AI);
  });

  it('offers the reader without the AI note when no AI is configured', async () => {
    getAiConfig.mockResolvedValue(null);

    await expect(withTextReaderOffer(ROUTE, 'both')).resolves.toBe(OFFER);
  });

  it('keeps the route when the reader is already downloaded', async () => {
    hasDownloadedReader.mockReturnValue(true);

    await expect(withTextReaderOffer(ROUTE, 'both')).resolves.toBe(ROUTE);
    expect(getAiConfig).not.toHaveBeenCalled();
  });

  it('keeps the route when the reader cannot be downloaded on this platform', async () => {
    mockDownloadable = false;

    await expect(withTextReaderOffer(ROUTE, 'both')).resolves.toBe(ROUTE);
    expect(textReader.refresh).not.toHaveBeenCalled();
  });

  it('keeps the route when the focus does not track nutrition', async () => {
    await expect(withTextReaderOffer(ROUTE, 'workout')).resolves.toBe(ROUTE);
  });

  it('keeps the route when the device has no camera', async () => {
    (readDeviceHasCamera as jest.Mock).mockReturnValue(false);

    await expect(withTextReaderOffer(ROUTE, 'both')).resolves.toBe(ROUTE);
  });

  it('keeps the route and reports the error when the AI lookup throws', async () => {
    const error = new Error('settings down');
    getAiConfig.mockRejectedValue(error);

    await expect(withTextReaderOffer(ROUTE, 'both')).resolves.toBe(ROUTE);
    expect(handleError).toHaveBeenCalledWith(error, 'textReaderOffer', { showSnackbar: false });
  });
});
