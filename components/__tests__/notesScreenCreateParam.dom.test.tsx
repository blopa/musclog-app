import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';

import NotesScreen from '@/app/app/(tabs)/notes';
import { NoteService } from '@/database/services/NoteService';

const mockParams: { create?: string } = {};
const mockSetParams = jest.fn();
const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ setParams: mockSetParams, navigate: mockNavigate }),
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US', resolvedLanguage: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({
    colors: { accent: { primary: '#000' }, text: { secondary: '#000' }, status: { error: '#f00' } },
    iconSize: { sm: 16 },
  }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ isAiConfigured: false }) }));
jest.mock('@/hooks/useDateFnsLocale', () => ({ useDateFnsLocale: () => undefined }));
jest.mock('@/hooks/useNotes', () => ({
  LATEST_NOTE_COUNT: 3,
  useNotes: () => ({ notes: [], isLoading: false, hasMore: false, loadMore: jest.fn() }),
}));
jest.mock('@/hooks/useVoiceActions', () => ({
  useVoiceActions: jest.fn(),
  useVoiceTask: () => ({ begin: jest.fn() }),
}));
jest.mock('@/components/CoachContext', () => ({ useCoach: () => ({ openCoach: jest.fn() }) }));
jest.mock('@/components/ScreenLayout', () => ({
  ScreenLayout: ({ children }: { children: unknown }) => children,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children: unknown }) => children,
}));
jest.mock('platework/src/components/AnimatedContent', () => ({
  AnimatedContent: ({ children }: { children: unknown }) => children,
}));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('@/components/theme/EmptyStateCard', () => ({ EmptyStateCard: () => null }));
jest.mock('@/components/theme/ScreenHeader', () => ({ ScreenHeader: () => null }));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/cards/NoteCard', () => ({ NoteCard: () => null }));
jest.mock('@/components/cards/NoteRow', () => ({ NoteRow: () => null }));
jest.mock('@/components/modals/GenericEditModal', () => ({
  GenericEditModal: ({
    visible,
    onClose,
    onSave,
  }: {
    visible: boolean;
    onClose: () => void;
    onSave: (values: Record<string, string>) => Promise<void>;
  }) =>
    visible ? (
      <div data-testid="notes-editor">
        <button type="button" onClick={onClose}>
          close-editor
        </button>
        <button type="button" onClick={() => void onSave({ title: '', body: 'hello' })}>
          save-editor
        </button>
      </div>
    ) : null,
}));
jest.mock('@/database/services/NoteService', () => ({
  NoteService: {
    createNote: jest.fn(() => Promise.resolve()),
    updateNote: jest.fn(() => Promise.resolve()),
  },
}));
jest.mock('@/utils/formatRelativeTime', () => ({ formatRelativeTime: () => '' }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/undoSnackbar', () => ({ runWithUndo: jest.fn() }));
jest.mock('@/utils/feedbackHaptics', () => ({ confirmHaptic: jest.fn() }));

const root = join(__dirname, '..', '..');

describe('notes screen create param', () => {
  beforeEach(() => {
    delete mockParams.create;
    mockSetParams.mockClear();
  });

  it('keeps the editor hidden without the create param', () => {
    render(<NotesScreen />);

    expect(screen.queryByTestId('notes-editor')).toBeNull();
  });

  it('opens the editor when the create param is set', () => {
    mockParams.create = '1';

    render(<NotesScreen />);

    expect(screen.getByTestId('notes-editor')).toBeTruthy();
  });

  it('clears the create param when the editor is closed', () => {
    mockParams.create = '1';

    render(<NotesScreen />);
    fireEvent.click(screen.getByText('close-editor'));

    expect(mockSetParams).toHaveBeenCalledWith({ create: undefined });
  });

  it('clears the create param after a successful save', async () => {
    mockParams.create = '1';

    render(<NotesScreen />);
    fireEvent.click(screen.getByText('save-editor'));

    await waitFor(() => expect(NoteService.createNote).toHaveBeenCalled());
    await waitFor(() => expect(mockSetParams).toHaveBeenCalledWith({ create: undefined }));
  });

  it('makes the home add-note action open the editor through the create param', () => {
    const source = readFileSync(join(root, 'components/home/useHomeShell.tsx'), 'utf8');

    expect(source).toContain(
      "add_note: () => router.navigate({ pathname: '/app/notes', params: { create: '1' } }),"
    );
  });
});
