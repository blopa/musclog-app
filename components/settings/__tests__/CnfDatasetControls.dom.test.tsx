import { fireEvent, render, screen } from '@testing-library/react';

import { CnfDatasetControls } from '@/components/settings/CnfDatasetControls';
import { useCnfStoreState } from '@/hooks/useCnfCatalogue';
import { cnfCatalogueStore } from '@/services/cnf/cnfCatalogueStore';
import type { CnfStoreState } from '@/services/cnf/cnfCatalogueStore';

jest.mock('@/hooks/useCnfCatalogue', () => ({ useCnfStoreState: jest.fn() }));
jest.mock('@/services/cnf/cnfCatalogueStore', () => ({
  cnfCatalogueStore: {
    download: jest.fn(async () => true),
    remove: jest.fn(async () => undefined),
  },
}));
jest.mock('@/utils/cnf/cnfDataset', () => ({ CNF_DATASET: { version: '2026.1' } }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatGroupedInteger: (n: number) => String(n) }),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

const mockUseCnfStoreState = useCnfStoreState as jest.Mock;

const installed = (version: string) => ({
  version,
  file: 'cnf.json',
  sha256: 'abc',
  bytes: 1000,
  foodCount: 5690,
  installedAt: 1,
});

function stateWith(patch: Partial<CnfStoreState>): CnfStoreState {
  return { checked: true, installed: null, downloading: false, failure: null, ...patch };
}

function renderWith(state: CnfStoreState) {
  mockUseCnfStoreState.mockReturnValue(state);
  return render(<CnfDatasetControls />);
}

describe('CnfDatasetControls', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders nothing before the store has checked the disk', () => {
    renderWith(stateWith({ checked: false }));

    expect(screen.queryByTestId('cnf-dataset-controls')).toBeNull();
  });

  it('offers a download when nothing is installed', () => {
    renderWith(stateWith({ installed: null }));

    expect(screen.getByText('settings.basicSettings.foodSearchCnfNotDownloaded')).toBeTruthy();
    fireEvent.click(screen.getByText('settings.basicSettings.cnfDownload'));
    expect(cnfCatalogueStore.download).toHaveBeenCalledTimes(1);
  });

  it('shows progress and no action button while downloading', () => {
    renderWith(stateWith({ downloading: true }));

    expect(screen.getByText('settings.basicSettings.foodSearchCnfDownloading')).toBeTruthy();
    expect(screen.queryByText('settings.basicSettings.cnfDownload')).toBeNull();
    expect(screen.queryByText('settings.basicSettings.cnfRetry')).toBeNull();
  });

  it('offers Try again after a failed download', () => {
    renderWith(stateWith({ failure: 'network' }));

    expect(screen.getByText('settings.basicSettings.foodSearchCnfFailed')).toBeTruthy();
    expect(screen.getByText('settings.basicSettings.cnfRetry')).toBeTruthy();
  });

  it('shows the ready line and a remove action for the current version', () => {
    renderWith(stateWith({ installed: installed('2026.1') }));

    expect(screen.getByText('settings.basicSettings.foodSearchCnfReady')).toBeTruthy();
    expect(screen.queryByText('settings.basicSettings.cnfDownload')).toBeNull();
    expect(screen.queryByText('settings.basicSettings.cnfUpdate')).toBeNull();
    fireEvent.click(screen.getByText('settings.basicSettings.cnfRemove'));
    expect(cnfCatalogueStore.remove).toHaveBeenCalledTimes(1);
  });

  it('offers an update when an older version is installed', () => {
    renderWith(stateWith({ installed: installed('2025.1') }));

    expect(screen.getByText('settings.basicSettings.cnfUpdate')).toBeTruthy();
    expect(screen.queryByText('settings.basicSettings.cnfDownload')).toBeNull();
  });
});
