import { act, fireEvent, render, screen } from '@testing-library/react';

import { SetDetailsSheet } from '../SetDetailsSheet';

import { handleError } from '@/utils/handleError';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('lucide-react-native', () => ({ SkipForward: () => null, Trash2: () => null }));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    title,
    onClose,
    children,
  }: {
    title: string;
    onClose: () => void;
    children?: React.ReactNode;
  }) => (
    <div>
      <span>{title}</span>
      <button onClick={onClose}>sheet-close</button>
      {children}
    </div>
  ),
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
jest.mock('platework/src/components/NumericTextField', () => ({
  NumericTextField: ({ accessibilityLabel }: { accessibilityLabel: string }) => (
    <input aria-label={accessibilityLabel} />
  ),
}));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
    editable,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    editable?: boolean;
  }) => (
    <label>
      {label}
      <textarea
        aria-label={label}
        value={value}
        readOnly={editable === false}
        onChange={(event) => onChangeText(event.target.value)}
      />
    </label>
  ),
}));

const draft = { rir: '', rpe: '', partials: '' } as never;

type Props = Partial<React.ComponentProps<typeof SetDetailsSheet>>;

function renderSheet(props: Props = {}) {
  const onSaveNote = props.onSaveNote ?? jest.fn(() => Promise.resolve());
  const onSkip = props.onSkip ?? jest.fn();
  const onClose = props.onClose ?? jest.fn();
  const onRemove = 'onRemove' in props ? props.onRemove : undefined;
  render(
    <SetDetailsSheet
      title="Set 1"
      draft={draft}
      locale="en-US"
      editable
      canSkip
      busy={false}
      onChange={jest.fn()}
      initialSetNote="felt heavy"
      onSaveNote={onSaveNote}
      onSkip={onSkip}
      onRemove={onRemove}
      onClose={onClose}
    />
  );
  return { onSaveNote, onSkip, onClose };
}

function noteField() {
  return screen.getByLabelText('trainingFlow.setNoteLabel') as HTMLTextAreaElement;
}

function changeNote(text: string) {
  fireEvent.change(noteField(), { target: { value: text } });
}

async function press(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
}

describe('SetDetailsSheet note behaviour', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calls onClose at once on Done when the note is unchanged', async () => {
    const { onSaveNote, onClose } = renderSheet();

    await press('trainingFlow.done');

    expect(onSaveNote).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('treats whitespace-only edits of the same note as unchanged', async () => {
    const { onSaveNote, onClose } = renderSheet();

    changeNote('  felt heavy  ');
    await press('trainingFlow.done');

    expect(onSaveNote).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('saves a changed note before calling onClose on Done', async () => {
    const order: string[] = [];
    const onSaveNote = jest.fn(async () => {
      order.push('save');
    });
    const onClose = jest.fn(() => {
      order.push('close');
    });
    renderSheet({ onSaveNote, onClose });

    changeNote('new note');
    await press('trainingFlow.done');

    expect(onSaveNote).toHaveBeenCalledWith('new note');
    expect(order).toEqual(['save', 'close']);
  });

  it('saves a changed note before calling onSkip', async () => {
    const order: string[] = [];
    const onSaveNote = jest.fn(async () => {
      order.push('save');
    });
    const onSkip = jest.fn(() => {
      order.push('skip');
    });
    renderSheet({ onSaveNote, onSkip });

    changeNote('skipped because of pain');
    await press('trainingFlow.skipSet');

    expect(onSaveNote).toHaveBeenCalledWith('skipped because of pain');
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['save', 'skip']);
  });

  it('calls onSkip without saving when the note is unchanged', async () => {
    const { onSaveNote, onSkip } = renderSheet();

    await press('trainingFlow.skipSet');

    expect(onSaveNote).not.toHaveBeenCalled();
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('removes the set without saving a changed note', async () => {
    const onRemove = jest.fn();
    const { onSaveNote } = renderSheet({ onRemove });

    changeNote('about to go');
    await press('trainingFlow.removeSet');

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onSaveNote).not.toHaveBeenCalled();
  });

  it('does not call the action and shows the error when the save fails', async () => {
    const failure = new Error('db down');
    const onSaveNote = jest.fn(() => Promise.reject(failure));
    const onClose = jest.fn();
    renderSheet({ onSaveNote, onClose });

    changeNote('will fail');
    await press('trainingFlow.done');

    expect(onClose).not.toHaveBeenCalled();
    expect(handleError).toHaveBeenCalledWith(failure, 'SetDetailsSheet.saveNote', {
      showSnackbar: false,
    });
    expect(screen.getByRole('alert').textContent).toBe('trainingFlow.setNoteFailed');
  });

  it('hides the error once the note is edited again', async () => {
    const onSaveNote = jest.fn(() => Promise.reject(new Error('nope')));
    renderSheet({ onSaveNote });

    changeNote('first try');
    await press('trainingFlow.done');
    expect(screen.getByRole('alert').textContent).toBe('trainingFlow.setNoteFailed');

    changeNote('second try');

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('retries the save when Done is pressed again after a failure', async () => {
    const onSaveNote = jest
      .fn<Promise<void>, [string]>()
      .mockRejectedValueOnce(new Error('nope'))
      .mockResolvedValueOnce(undefined);
    const onClose = jest.fn();
    renderSheet({ onSaveNote, onClose });

    changeNote('retry me');
    await press('trainingFlow.done');
    expect(onClose).not.toHaveBeenCalled();

    await press('trainingFlow.done');

    expect(onSaveNote).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('disables the actions and the note field while a save is pending', async () => {
    let resolveSave: () => void = () => undefined;
    const onSaveNote = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        })
    );
    const onClose = jest.fn();
    renderSheet({ onSaveNote, onClose, canSkip: true, onRemove: jest.fn() });

    changeNote('pending note');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.done' }));
    });

    expect(screen.getByRole('button', { name: 'trainingFlow.done' }).hasAttribute('disabled')).toBe(
      true
    );
    expect(
      screen.getByRole('button', { name: 'trainingFlow.removeSet' }).hasAttribute('disabled')
    ).toBe(true);
    expect(noteField().readOnly).toBe(true);

    await act(async () => {
      resolveSave();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not call onSaveNote twice on a second press while saving', async () => {
    let resolveSave: () => void = () => undefined;
    const onSaveNote = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSave = resolve;
        })
    );
    const onClose = jest.fn();
    renderSheet({ onSaveNote, onClose });

    changeNote('once only');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.done' }));
      fireEvent.click(screen.getByRole('button', { name: 'trainingFlow.done' }));
    });

    expect(onSaveNote).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSave();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('saves a changed note before onClose when the sheet is dismissed', async () => {
    const order: string[] = [];
    const onSaveNote = jest.fn(async () => {
      order.push('save');
    });
    const onClose = jest.fn(() => {
      order.push('close');
    });
    renderSheet({ onSaveNote, onClose });

    changeNote('dismissed note');
    await press('sheet-close');

    expect(onSaveNote).toHaveBeenCalledWith('dismissed note');
    expect(order).toEqual(['save', 'close']);
  });

  it('closes without saving when the sheet is dismissed with an unchanged note', async () => {
    const { onSaveNote, onClose } = renderSheet();

    await press('sheet-close');

    expect(onSaveNote).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('discards the note on dismiss after a failed save without saving again', async () => {
    const onSaveNote = jest.fn(() => Promise.reject(new Error('nope')));
    const onClose = jest.fn();
    renderSheet({ onSaveNote, onClose });

    changeNote('lost note');
    await press('trainingFlow.done');
    expect(onSaveNote).toHaveBeenCalledTimes(1);

    await press('sheet-close');

    expect(onSaveNote).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
