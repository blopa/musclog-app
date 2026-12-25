import type { ReactNode } from 'react';

import type { FullScreenScroller } from '@/components/modals/FullScreenModal';
import type Exercise from '@/database/models/Exercise';

import { ExercisePickerCreate } from './ExercisePickerCreate';
import { ExercisePickerList, type ExercisePickerListProps } from './ExercisePickerList';

type ExercisePickerModalArgs = Omit<ExercisePickerListProps, 'scroller'> & {
  listShown?: boolean;
  onCreated: (exercise: Exercise) => void;
};

export function exercisePickerModalProps({
  listShown = true,
  onCreated,
  ...list
}: ExercisePickerModalArgs): {
  renderScroller: ((scroller: FullScreenScroller) => ReactNode) | undefined;
  modals: ReactNode;
} {
  return {
    renderScroller: listShown
      ? (scroller: FullScreenScroller) => <ExercisePickerList scroller={scroller} {...list} />
      : undefined,
    modals: <ExercisePickerCreate picker={list.picker} onCreated={onCreated} />,
  };
}
