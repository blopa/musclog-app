import { fireEvent, render, screen } from '@testing-library/react';

import { PhotoChoiceSheet } from '@/components/camera/PhotoChoiceSheet';

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
let mockTextReaderDownloadable = false;

jest.mock('@/services/textReader', () => ({
  get isTextReaderDownloadable() {
    return mockTextReaderDownloadable;
  },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ children, footer }: { children?: React.ReactNode; footer?: React.ReactNode }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));

function renderSheet(overrides: Partial<Parameters<typeof PhotoChoiceSheet>[0]> = {}) {
  const handlers = {
    onReadLabel: jest.fn(),
    onReadMeal: jest.fn(),
    onTypeBarcode: jest.fn(),
    onSearchFood: jest.fn(),
    onCreateFood: jest.fn(),
    onRetake: jest.fn(),
    onOpenAiSettings: jest.fn(),
    onClose: jest.fn(),
  };
  render(
    <PhotoChoiceSheet
      visible
      reason={{ kind: 'unsure' }}
      canReadLabel
      canReadMeal
      {...handlers}
      {...overrides}
    />
  );

  return handlers;
}

describe('PhotoChoiceSheet', () => {
  it('shows every choice when AI can read the photo', () => {
    renderSheet();

    expect(screen.getByTestId('photo-choice-label')).toBeTruthy();
    expect(screen.getByTestId('photo-choice-meal')).toBeTruthy();
    expect(screen.getByTestId('photo-choice-barcode')).toBeTruthy();
    expect(screen.getByTestId('photo-choice-search')).toBeTruthy();
    expect(screen.getByTestId('photo-choice-create')).toBeTruthy();
    expect(screen.getByTestId('photo-choice-retake')).toBeTruthy();
  });

  it('hides the label and meal choices without AI and shows the AI footer', () => {
    renderSheet({ canReadLabel: false, canReadMeal: false });

    expect(screen.queryByTestId('photo-choice-label')).toBeNull();
    expect(screen.queryByTestId('photo-choice-meal')).toBeNull();
    expect(screen.getByText('food.photoChoice.aiOff')).toBeTruthy();
    expect(screen.getByText('food.photoChoice.openAiSettings')).toBeTruthy();
  });

  it('names the text reader when it can be downloaded and the label reading is unavailable', () => {
    mockTextReaderDownloadable = true;
    renderSheet({ canReadLabel: false, canReadMeal: false });

    expect(screen.getByText('food.photoChoice.readerOff')).toBeTruthy();
    expect(screen.queryByText('food.photoChoice.aiOff')).toBeNull();
    mockTextReaderDownloadable = false;
  });

  it('shows the meal footer when only the label reading is unavailable', () => {
    renderSheet({ canReadLabel: true, canReadMeal: false });

    expect(screen.queryByTestId('photo-choice-meal')).toBeNull();
    expect(screen.getByText('food.photoChoice.mealOff')).toBeTruthy();
  });

  it('has no footer when both AI readings are available', () => {
    renderSheet();

    expect(screen.queryByText('food.photoChoice.openAiSettings')).toBeNull();
  });

  it('calls the handler without closing the sheet for each choice', () => {
    const handlers = renderSheet();

    fireEvent.click(screen.getByTestId('photo-choice-label'));
    fireEvent.click(screen.getByTestId('photo-choice-meal'));
    fireEvent.click(screen.getByTestId('photo-choice-barcode'));
    fireEvent.click(screen.getByTestId('photo-choice-search'));
    fireEvent.click(screen.getByTestId('photo-choice-create'));
    fireEvent.click(screen.getByTestId('photo-choice-retake'));

    expect(handlers.onReadLabel).toHaveBeenCalledTimes(1);
    expect(handlers.onReadMeal).toHaveBeenCalledTimes(1);
    expect(handlers.onTypeBarcode).toHaveBeenCalledTimes(1);
    expect(handlers.onSearchFood).toHaveBeenCalledTimes(1);
    expect(handlers.onCreateFood).toHaveBeenCalledTimes(1);
    expect(handlers.onRetake).toHaveBeenCalledTimes(1);
    expect(handlers.onClose).not.toHaveBeenCalled();
  });

  it('opens AI settings from the footer', () => {
    const handlers = renderSheet({ canReadLabel: false, canReadMeal: false });

    fireEvent.click(screen.getByText('food.photoChoice.openAiSettings'));

    expect(handlers.onOpenAiSettings).toHaveBeenCalledTimes(1);
  });
});
