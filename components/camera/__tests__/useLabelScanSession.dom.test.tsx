import { act, renderHook } from '@testing-library/react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useLabelScanSession } from '@/components/camera/useLabelScanSession';
import { useSettings } from '@/hooks/useSettings';
import { type OcrResult, recognizeText } from '@/services/OcrService';
import { extractMacrosFromLabelPhoto, extractMacrosFromLabelText } from '@/utils/coachFeatures';
import { readFileAsStringAsync } from '@/utils/file';
import { inBackground } from '@/utils/inBackground';
import { showSnackbar } from '@/utils/snackbarService';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn(async () => undefined) },
}));
jest.mock('@/services/OcrService', () => ({ recognizeText: jest.fn() }));
jest.mock('@/utils/coachFeatures', () => ({
  extractMacrosFromLabelPhoto: jest.fn(),
  extractMacrosFromLabelText: jest.fn(),
}));
jest.mock('@/utils/file', () => ({ readFileAsStringAsync: jest.fn() }));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/inBackground', () => ({ inBackground: jest.fn() }));

const AI_FAILED = 'food.aiCamera.aiAnalysisFailed';
const product = { name: 'Yoghurt', calories: 120, protein: 5, carbs: 10, fat: 3 };

let mockConfig: Record<string, unknown>;
let mockAborted: boolean;
let taskResult: unknown;

const ai = {
  run: jest.fn(async ({ task }: { task: (ctx: unknown) => Promise<unknown> }) => {
    taskResult = await task({
      signal: { aborted: mockAborted },
      config: mockConfig,
    });
  }),
};

const mockedUseSettings = useSettings as unknown as jest.Mock;

function setup(overrides: { prefersText?: boolean; onProduct?: jest.Mock } = {}) {
  const onProduct = overrides.onProduct ?? jest.fn();
  const hook = renderHook(() =>
    useLabelScanSession({
      visible: true,
      ai: ai as never,
      prefersText: overrides.prefersText ?? false,
      onProduct,
    })
  );

  return { ...hook, onProduct };
}

async function takePhoto(result: ReturnType<typeof setup>['result'], uri = 'file:///label.jpg') {
  await act(async () => {
    await result.current.takePhoto(uri);
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockConfig = { provider: 'gemini' };
  mockAborted = false;
  taskResult = undefined;
  mockedUseSettings.mockReturnValue({ labelEnergyUnit: '', energyUnit: 'kj' });
  (recognizeText as jest.Mock).mockResolvedValue({ text: 'Energy 120 kcal' });
  (extractMacrosFromLabelText as jest.Mock).mockResolvedValue(product);
  (extractMacrosFromLabelPhoto as jest.Mock).mockResolvedValue(product);
  (readFileAsStringAsync as jest.Mock).mockResolvedValue('BASE64');
});

describe('useLabelScanSession energy unit', () => {
  it('uses the label energy setting, not the app energy unit', () => {
    const { result } = setup();

    expect(result.current.energy.unit).toBe('');
  });

  it('stores a chosen unit in the label setting', () => {
    const { result } = setup();

    act(() => result.current.energy.onChange('kj'));
    act(() => result.current.energy.onChange(''));

    expect(SettingsService.set).toHaveBeenNthCalledWith(1, SETTINGS.labelEnergyUnit, 'kj');
    expect(SettingsService.set).toHaveBeenNthCalledWith(2, SETTINGS.labelEnergyUnit, '');
    expect(inBackground).toHaveBeenCalledTimes(2);
  });
});

describe('useLabelScanSession photo reading', () => {
  it('reads the text of an on-device label and never the photo', async () => {
    mockConfig = { provider: 'on-device' };
    const { result } = setup();

    await takePhoto(result);

    expect(recognizeText).toHaveBeenCalledWith('file:///label.jpg', 'en-US');
    expect(extractMacrosFromLabelText).toHaveBeenCalledWith(mockConfig, 'Energy 120 kcal', {
      energyUnit: '',
      note: '',
    });
    expect(readFileAsStringAsync).not.toHaveBeenCalled();
  });

  it('reads the text of a cloud label when the person prefers text', async () => {
    const { result } = setup({ prefersText: true });

    await takePhoto(result);

    expect(recognizeText).toHaveBeenCalledWith('file:///label.jpg', 'en-US');
    expect(extractMacrosFromLabelText).toHaveBeenCalled();
    expect(readFileAsStringAsync).not.toHaveBeenCalled();
  });

  it('sends the photo as base64 to a cloud provider by default', async () => {
    const { result } = setup();

    await takePhoto(result);

    expect(readFileAsStringAsync).toHaveBeenCalledWith('file:///label.jpg', {
      encoding: 'base64',
    });
    expect(extractMacrosFromLabelPhoto).toHaveBeenCalledWith(mockConfig, 'BASE64', {
      energyUnit: '',
      note: '',
    });
    expect(recognizeText).not.toHaveBeenCalled();
  });

  it('passes the note set with setNote to the extraction', async () => {
    const { result } = setup();

    act(() => result.current.setNote('Strawberry yoghurt'));
    await takePhoto(result);

    expect(extractMacrosFromLabelPhoto).toHaveBeenCalledWith(mockConfig, 'BASE64', {
      energyUnit: '',
      note: 'Strawberry yoghurt',
    });
  });

  it('hands over the product and finishes without a message', async () => {
    const { result, onProduct } = setup();

    await takePhoto(result);

    expect(onProduct).toHaveBeenCalledWith(product);
    expect(taskResult).toBeNull();
  });

  it('shows the failure message when extraction returns nothing', async () => {
    (extractMacrosFromLabelPhoto as jest.Mock).mockResolvedValue(null);
    const { result, onProduct } = setup();

    await takePhoto(result);

    expect(taskResult).toBe(AI_FAILED);
    expect(onProduct).not.toHaveBeenCalled();
  });

  it('shows the failure message for whitespace-only OCR text without extracting', async () => {
    (recognizeText as jest.Mock).mockResolvedValue({ text: '   \n  ' });
    mockConfig = { provider: 'on-device' };
    const { result, onProduct } = setup();

    await takePhoto(result);

    expect(taskResult).toBe(AI_FAILED);
    expect(extractMacrosFromLabelText).not.toHaveBeenCalled();
    expect(onProduct).not.toHaveBeenCalled();
  });

  it('returns null and reports nothing when the request was aborted', async () => {
    mockAborted = true;
    const { result, onProduct } = setup();

    await takePhoto(result);

    expect(taskResult).toBeNull();
    expect(onProduct).not.toHaveBeenCalled();
  });
});

describe('useLabelScanSession supplied OCR result', () => {
  it('extracts from the supplied OCR text without running OCR on the text path', async () => {
    const { result } = setup({ prefersText: true });

    await act(async () => {
      await result.current.takePhoto('file:///label.jpg', { ocr: { text: 'Read text' } });
    });

    expect(recognizeText).not.toHaveBeenCalled();
    expect(extractMacrosFromLabelText).toHaveBeenCalledWith(mockConfig, 'Read text', {
      energyUnit: '',
      note: '',
    });
  });
});

describe('useLabelScanSession line positions', () => {
  const blocks = [{ text: 'Energy 120 kcal' }] as OcrResult['blocks'];

  it('passes the blocks of its own OCR read to the extraction', async () => {
    (recognizeText as jest.Mock).mockResolvedValue({ text: 'Energy 120 kcal', blocks });
    const { result } = setup({ prefersText: true });

    await takePhoto(result);

    expect(jest.mocked(extractMacrosFromLabelText).mock.calls[0][2]).toEqual(
      expect.objectContaining({ blocks })
    );
  });

  it('passes the blocks of a supplied OCR result to the extraction', async () => {
    const { result } = setup({ prefersText: true });

    await act(async () => {
      await result.current.takePhoto('file:///label.jpg', {
        ocr: { text: 'Read text', blocks },
      });
    });

    expect(jest.mocked(extractMacrosFromLabelText).mock.calls[0][2]).toEqual(
      expect.objectContaining({ blocks })
    );
  });
});

describe('useLabelScanSession failure reporting', () => {
  it('reports a failure to the onFailure callback instead of the snackbar', async () => {
    const { result } = setup();
    const onFailure = jest.fn();

    await act(async () => {
      await result.current.takePhoto('file:///label.jpg', { onFailure });
    });

    const options = ai.run.mock.calls.at(-1)?.[0] as { onError: (message: string) => void };
    options.onError('boom');

    expect(onFailure).toHaveBeenCalledWith('boom');
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it('falls back to the snackbar when no onFailure is given', async () => {
    const { result } = setup();

    await act(async () => {
      await result.current.takePhoto('file:///label.jpg');
    });

    const options = ai.run.mock.calls.at(-1)?.[0] as { onError: (message: string) => void };
    options.onError('boom');

    expect(showSnackbar).toHaveBeenCalledWith('error', 'boom');
  });
});
