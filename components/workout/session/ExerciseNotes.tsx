import { Pin, StickyNote } from 'lucide-react-native';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export type SessionNote = { kind: 'pinned' | 'session'; text: string };

export function ExerciseNotes({ notes, onPress }: { notes: SessionNote[]; onPress: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (!notes.length) {
    return null;
  }

  return (
    <SkinPressable
      accessibilityRole="button"
      accessibilityLabel={t('workoutSession.notes.edit')}
      onPress={onPress}
      className="gap-1 rounded-control bg-bg-tint p-3"
    >
      {notes.map((note) => {
        const Icon = note.kind === 'pinned' ? Pin : StickyNote;
        return (
          <View key={`${note.kind}:${note.text}`} className="flex-row items-start gap-2">
            <View className="pt-0.5">
              <Icon size={theme.iconSize.xs} color={theme.colors.text.tertiary} />
            </View>
            <Text className="flex-1 text-sm text-text-secondary" numberOfLines={3}>
              {note.text}
            </Text>
          </View>
        );
      })}
    </SkinPressable>
  );
}
