import { act, fireEvent, render, screen } from '@testing-library/react';

import { StorageUsageModal } from '@/components/modals/StorageUsageModal';

jest.mock('react-i18next', () => {
  const value = {
    t: (key: string, params?: Record<string, string>) =>
      params?.name ? `${key}:${params.name}` : key,
  };
  return {
    initReactI18next: { type: '3rdParty', init: () => undefined },
    useTranslation: () => value,
  };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US' }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/services/storageUsage', () => ({
  clearStorageCategory: jest.fn(async () => 5),
  measureStorage: jest.fn(async () => ({
    categories: [{ id: 'localAiModels', bytes: 5 }],
    totalBytes: 5,
  })),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
// A closing dialog stays on screen while it fades, so this one keeps its text when not visible.
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    title,
    message,
    onClose,
  }: {
    visible: boolean;
    title: string;
    message: string;
    onClose: () => void;
  }) => (
    <div data-testid="dialog" data-visible={visible}>
      <span data-testid="dialog-title">{title}</span>
      <span data-testid="dialog-message">{message}</span>
      <button onClick={onClose}>dismiss</button>
    </div>
  ),
}));
jest.mock('@/components/LoadableContent', () => ({
  LoadableContent: ({
    content,
    children,
  }: {
    content: unknown;
    children: (value: unknown) => React.ReactNode;
  }) => (content ? <>{children(content)}</> : null),
}));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SkeletonLoader', () => ({ SkeletonLoader: () => null }));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));

describe('StorageUsageModal', () => {
  it('keeps the category in the dialog text while the dialog closes', async () => {
    await act(async () => {
      render(<StorageUsageModal visible onClose={jest.fn()} />);
    });

    fireEvent.click(screen.getByText('settings.advancedSettings.storage.clear'));
    const title = screen.getByTestId('dialog-title').textContent;
    const message = screen.getByTestId('dialog-message').textContent;
    fireEvent.click(screen.getByText('dismiss'));

    expect(screen.getByTestId('dialog').getAttribute('data-visible')).toBe('false');
    expect(title).toContain('categories.localAiModels.name');
    expect(screen.getByTestId('dialog-title').textContent).toBe(title);
    expect(screen.getByTestId('dialog-message').textContent).toBe(message);
  });
});
