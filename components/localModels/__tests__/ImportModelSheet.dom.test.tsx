import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Linking } from 'react-native';

import { ImportModelSheet } from '@/components/localModels/ImportModelSheet';
import type { LocalModelManifest } from '@/constants/localModels';
import { pickModelFiles } from '@/utils/pickModelFiles';

const mockPick = pickModelFiles as jest.Mock;

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useStorageSizeFormatter', () => ({
  useStorageSizeFormatter: () => (bytes: number) => `${bytes}B`,
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/pickModelFiles', () => ({ pickModelFiles: jest.fn() }));
jest.mock('@/components/modals/CenteredModal', () => ({
  CenteredModal: ({
    visible,
    title,
    footer,
    children,
  }: {
    visible: boolean;
    title: string;
    footer: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <span>{title}</span>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
    i18n: { language: 'en-US' },
  }),
}));

const manifest = {
  id: 'test-model',
  displayName: 'Test',
  vendor: 'Vendor',
  repo: 'owner/model',
  revision: 'a'.repeat(40),
  licenseName: 'MIT',
  licenseUrl: 'https://example.com/license',
  languages: [],
  files: [
    { role: 'model', path: 'weights/model.gguf', bytes: 1000, sha256: 'x', optional: false },
    { role: 'projector', path: 'mmproj.gguf', bytes: 200, sha256: 'y', optional: true },
  ],
} as unknown as LocalModelManifest;

const picked = [
  { uri: 'file:///a/model.gguf', name: 'model.gguf', size: 1000 },
  { uri: 'file:///a/mmproj.gguf', name: 'mmproj.gguf', size: 200 },
];

describe('ImportModelSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  });

  it('lists the manifest files by name and size', () => {
    render(
      <ImportModelSheet visible onClose={jest.fn()} manifest={manifest} onImport={jest.fn()} />
    );
    expect(screen.getByText(/"name":"model.gguf".*"size":"1000B"/)).toBeTruthy();
    expect(screen.getByText(/"name":"mmproj.gguf".*"size":"200B"/)).toBeTruthy();
    expect(screen.getByText('onDeviceAi.model.import.optionalFile')).toBeTruthy();
  });

  it('opens the revision page on Hugging Face', () => {
    render(
      <ImportModelSheet visible onClose={jest.fn()} manifest={manifest} onImport={jest.fn()} />
    );
    fireEvent.click(screen.getByText('onDeviceAi.model.import.getFiles'));
    expect(Linking.openURL).toHaveBeenCalledWith(
      `https://huggingface.co/owner/model/tree/${'a'.repeat(40)}`
    );
  });

  it('imports the picked files and closes on success', async () => {
    mockPick.mockResolvedValue(picked);
    const onImport = jest.fn().mockResolvedValue({ ok: true });
    const onClose = jest.fn();
    render(<ImportModelSheet visible onClose={onClose} manifest={manifest} onImport={onImport} />);
    fireEvent.click(screen.getByText('onDeviceAi.model.import.pick'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onImport).toHaveBeenCalledWith(picked);
  });

  it('shows the mapped error and stays open when the import fails', async () => {
    mockPick.mockResolvedValue(picked);
    const onImport = jest.fn().mockResolvedValue({ ok: false, reason: 'duplicate' });
    const onClose = jest.fn();
    render(<ImportModelSheet visible onClose={onClose} manifest={manifest} onImport={onImport} />);
    fireEvent.click(screen.getByText('onDeviceAi.model.import.pick'));
    expect(await screen.findByText('onDeviceAi.model.import.errors.duplicate')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('names the wrong size', async () => {
    mockPick.mockResolvedValue(picked);
    const onImport = jest.fn().mockResolvedValue({ ok: false, reason: 'wrongSize' });
    render(
      <ImportModelSheet visible onClose={jest.fn()} manifest={manifest} onImport={onImport} />
    );
    fireEvent.click(screen.getByText('onDeviceAi.model.import.pick'));
    expect(await screen.findByText('onDeviceAi.model.import.errors.wrongSize')).toBeTruthy();
  });

  it('resets and shows the storage message when the import rejects', async () => {
    mockPick.mockResolvedValue(picked);
    const onImport = jest.fn().mockRejectedValue(new Error('boom'));
    render(
      <ImportModelSheet visible onClose={jest.fn()} manifest={manifest} onImport={onImport} />
    );
    fireEvent.click(screen.getByText('onDeviceAi.model.import.pick'));
    expect(await screen.findByText('onDeviceAi.model.import.errors.storage')).toBeTruthy();
    expect((screen.getByText('onDeviceAi.model.import.pick') as HTMLButtonElement).disabled).toBe(
      false
    );
  });

  it('resets and shows the storage message when the picker throws', async () => {
    mockPick.mockRejectedValue(new Error('picker'));
    const onImport = jest.fn();
    render(
      <ImportModelSheet visible onClose={jest.fn()} manifest={manifest} onImport={onImport} />
    );
    fireEvent.click(screen.getByText('onDeviceAi.model.import.pick'));
    expect(await screen.findByText('onDeviceAi.model.import.errors.storage')).toBeTruthy();
    expect(onImport).not.toHaveBeenCalled();
    expect((screen.getByText('onDeviceAi.model.import.pick') as HTMLButtonElement).disabled).toBe(
      false
    );
  });

  it('clears the error when the sheet closes', async () => {
    mockPick.mockResolvedValue(picked);
    const onImport = jest.fn().mockResolvedValue({ ok: false, reason: 'duplicate' });
    const onClose = jest.fn();
    const { rerender } = render(
      <ImportModelSheet visible onClose={onClose} manifest={manifest} onImport={onImport} />
    );
    fireEvent.click(screen.getByText('onDeviceAi.model.import.pick'));
    await screen.findByText('onDeviceAi.model.import.errors.duplicate');
    mockPick.mockResolvedValue(picked);
    onImport.mockResolvedValue({ ok: true });
    fireEvent.click(screen.getByText('onDeviceAi.model.import.pick'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    rerender(
      <ImportModelSheet visible onClose={onClose} manifest={manifest} onImport={onImport} />
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('does nothing when the picker is cancelled', async () => {
    mockPick.mockResolvedValue(null);
    const onImport = jest.fn();
    render(
      <ImportModelSheet visible onClose={jest.fn()} manifest={manifest} onImport={onImport} />
    );
    fireEvent.click(screen.getByText('onDeviceAi.model.import.pick'));
    await waitFor(() => expect(mockPick).toHaveBeenCalled());
    expect(onImport).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
