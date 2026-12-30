/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';

import { PromptLanguageConfirmModal } from '@/components/settings/PromptLanguageConfirmModal';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({ visible, title, confirmLabel, onConfirm, onClose }: any) =>
    visible ? (
      <div>
        <p>{title}</p>
        <button onClick={onConfirm}>{confirmLabel}</button>
        <button onClick={onClose}>cancel</button>
      </div>
    ) : null,
}));

const KEY = 'settings.aiSettings.promptLanguage';

function renderModal(isOnDevice: boolean) {
  const onConfirm = jest.fn();
  const onClose = jest.fn();
  render(
    <PromptLanguageConfirmModal
      language="nl-NL"
      isOnDevice={isOnDevice}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );

  return { onConfirm, onClose };
}

describe('PromptLanguageConfirmModal', () => {
  it('changes the language after one confirmation with a cloud provider', () => {
    const { onConfirm, onClose } = renderModal(false);

    fireEvent.click(screen.getByText(`${KEY}.confirm`));

    expect(onConfirm).toHaveBeenCalledWith('nl-NL');
    expect(onClose).toHaveBeenCalled();
  });

  it('asks a second time with on-device AI', () => {
    const { onConfirm } = renderModal(true);

    fireEvent.click(screen.getByText(`${KEY}.confirm`));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText(`${KEY}.onDeviceTitle`)).toBeTruthy();

    fireEvent.click(screen.getByText(`${KEY}.onDeviceConfirm`));

    expect(onConfirm).toHaveBeenCalledWith('nl-NL');
  });

  it('changes nothing on cancel', () => {
    const { onConfirm, onClose } = renderModal(true);

    fireEvent.click(screen.getByText('cancel'));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
