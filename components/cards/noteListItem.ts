import type Note from '@/database/models/Note';

export type NoteListItemProps = {
  note: Note;
  relativeTime: string;
  onPress: () => void;
  onMenuPress: () => void;
};
