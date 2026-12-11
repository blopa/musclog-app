import type { DiarySelection } from './foodDiarySelection';

export type DiaryActionScope = 'selection' | 'food' | 'meal' | 'group';

export type DiaryTransferMode = 'copy' | 'move' | 'split';

export type DiaryPanelKind = DiaryTransferMode | 'scale' | 'combine' | 'increase';

export type DiaryActionKind = DiaryPanelKind | 'delete';

export type DiaryActionTarget = {
  scope: DiaryActionScope;
  selection: DiarySelection;
  subjectName: string;
};

export type DiaryActionRequest = DiaryActionTarget & { panel: DiaryPanelKind };

type TransferCopy = {
  titleKey?: string;
  successKey: string;
};

type DeleteCopy = {
  successKey: string;
  errorKey: string;
  params: (target: DiaryActionTarget) => Record<string, string | number>;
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
      successKey: 'food.selection.deleteSuccess',
      errorKey: 'food.actions.deleteAllError',
      params: (target) => ({ count: target.selection.itemCount }),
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
      successKey: 'food.actions.deleteSuccess',
      errorKey: 'food.actions.deleteError',
      params: (target) => ({ foodName: target.subjectName }),
    },
  },
  meal: {
    transfer: SINGLE_SUBJECT_TRANSFER,
    delete: {
      successKey: 'food.actions.deleteAllSuccess',
      errorKey: 'food.actions.deleteAllError',
      params: (target) => ({ mealName: target.subjectName }),
    },
  },
  group: {
    transfer: SINGLE_SUBJECT_TRANSFER,
    delete: {
      successKey: 'food.actions.deleteAllSuccess',
      errorKey: 'food.actions.deleteAllError',
      params: () => ({}),
    },
  },
} as const satisfies Record<DiaryActionScope, ScopeCopy>;
