import type { DiarySelection } from './foodDiarySelection';

export type DiaryActionScope = 'selection' | 'food' | 'meal' | 'group';

export type DiaryTransferMode = 'copy' | 'move' | 'split';

export type DiaryPanelKind = DiaryTransferMode | 'scale' | 'combine' | 'delete';

export type DiaryActionRequest = {
  scope: DiaryActionScope;
  panel: DiaryPanelKind;
  selection: DiarySelection;
  subjectName: string;
};

type TransferCopy = {
  titleKey?: string;
  successKey: string;
};

type DeleteCopy = {
  titleKey: string;
  messageKey: string;
  successKey: string;
  errorKey: string;
  params: (request: DiaryActionRequest) => Record<string, string | number>;
};

type ScopeCopy = {
  transfer: Record<DiaryTransferMode, TransferCopy>;
  delete: DeleteCopy;
};

export const DIARY_TRANSFER_ERROR_KEYS = {
  copy: 'food.actions.copyError',
  move: 'food.actions.moveError',
  split: 'food.actions.splitError',
} as const satisfies Record<DiaryTransferMode, string>;

const SINGLE_SUBJECT_TRANSFER = {
  copy: { successKey: 'food.actions.copySuccess' },
  move: { successKey: 'food.actions.moveSuccess' },
  split: { successKey: 'food.actions.splitSuccess' },
} as const satisfies Record<DiaryTransferMode, TransferCopy>;

export const DIARY_SCOPE_COPY = {
  selection: {
    transfer: {
      copy: {
        titleKey: 'food.selection.copyModalTitle',
        successKey: 'food.selection.copySuccess',
      },
      move: {
        titleKey: 'food.selection.moveModalTitle',
        successKey: 'food.selection.moveSuccess',
      },
      split: SINGLE_SUBJECT_TRANSFER.split,
    },
    delete: {
      titleKey: 'food.selection.deleteConfirmTitle',
      messageKey: 'food.selection.deleteConfirmMessage',
      successKey: 'food.selection.deleteSuccess',
      errorKey: 'food.actions.deleteAllError',
      params: (request) => ({ count: request.selection.itemCount }),
    },
  },
  food: {
    transfer: {
      ...SINGLE_SUBJECT_TRANSFER,
      split: {
        titleKey: 'food.actions.splitFoodModalTitle',
        successKey: 'food.actions.splitSuccess',
      },
    },
    delete: {
      titleKey: 'food.actions.deleteConfirmTitle',
      messageKey: 'food.actions.deleteConfirmMessage',
      successKey: 'food.actions.deleteSuccess',
      errorKey: 'food.actions.deleteError',
      params: (request) => ({ foodName: request.subjectName }),
    },
  },
  meal: {
    transfer: SINGLE_SUBJECT_TRANSFER,
    delete: {
      titleKey: 'food.actions.deleteAllConfirmTitle',
      messageKey: 'food.actions.deleteAllConfirmMessage',
      successKey: 'food.actions.deleteAllSuccess',
      errorKey: 'food.actions.deleteAllError',
      params: (request) => ({ mealName: request.subjectName }),
    },
  },
  group: {
    transfer: SINGLE_SUBJECT_TRANSFER,
    delete: {
      titleKey: 'food.mealGroup.deleteGroup',
      messageKey: 'food.mealGroup.deleteGroupWarning',
      successKey: 'food.actions.deleteAllSuccess',
      errorKey: 'food.actions.deleteAllError',
      params: () => ({}),
    },
  },
} as const satisfies Record<DiaryActionScope, ScopeCopy>;
