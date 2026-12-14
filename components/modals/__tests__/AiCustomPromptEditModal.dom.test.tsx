import { fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';

import { AiCustomPromptEditModal } from '@/components/modals/AiCustomPromptEditModal';

const mockCreatePrompt = jest.fn(async () => {});
const mockUpdatePrompt = jest.fn(async () => {});

jest.mock('@/hooks/useAiCustomPrompts', () => ({
  useAiCustomPrompts: () => ({ createPrompt: mockCreatePrompt, updatePrompt: mockUpdatePrompt }),
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    footer,
    children,
  }: {
    visible: boolean;
    footer?: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({ visible, title }: { visible: boolean; title: string }) =>
    visible ? <div>{title}</div> : null,
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/lang/lang', () => ({ DEFAULT_LANG: 'en-US' }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

describe('AiCustomPromptEditModal footer', () => {
  beforeEach(() => {
    mockCreatePrompt.mockClear();
    mockUpdatePrompt.mockClear();
  });

  it('saves a new prompt from the pinned Save prompt button', async () => {
    const onClose = jest.fn();
    render(createElement(AiCustomPromptEditModal, { visible: true, onClose }));
    fireEvent.change(screen.getByPlaceholderText('settings.aiSettings.promptNamePlaceholder'), {
      target: { value: 'Macros' },
    });
    fireEvent.change(screen.getByPlaceholderText('settings.aiSettings.promptContentPlaceholder'), {
      target: { value: 'Keep answers short' },
    });
    const save = screen.getByRole('button', { name: 'settings.aiSettings.savePrompt' });
    expect((save as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(save);
    await screen.findByRole('button', { name: 'settings.aiSettings.savePrompt' });
    expect(mockCreatePrompt).toHaveBeenCalledWith('Macros', 'Keep answers short', true, 'general');
  });

  it('closes from the Cancel button', () => {
    const onClose = jest.fn();
    render(createElement(AiCustomPromptEditModal, { visible: true, onClose }));
    fireEvent.click(screen.getByRole('button', { name: 'common.cancel' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('asks before discarding typed text when closed from Cancel', () => {
    const onClose = jest.fn();
    render(createElement(AiCustomPromptEditModal, { visible: true, onClose }));
    fireEvent.change(screen.getByPlaceholderText('settings.aiSettings.promptNamePlaceholder'), {
      target: { value: 'Macros' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'common.cancel' }));

    expect(screen.getByText('common.discardChanges.title')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
