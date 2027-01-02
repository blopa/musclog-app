import { MenuButton } from 'platework/src/components/MenuButton';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import type { NoteListItemProps } from './noteListItem';

export function NoteCard({ note, relativeTime, onPress, onMenuPress }: NoteListItemProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const ripple = usePressRipple();

  return (
    <SkinPressable
      onPress={onPress}
      accessibilityActions={[{ name: 'more', label: t('common.a11y.moreOptions') }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'more') {
          onMenuPress();
        }
      }}
      {...ripple}
      className="flex-1 overflow-hidden active:opacity-80"
      style={{
        borderRadius: theme.borderRadius.card,
        backgroundColor: theme.colors.background.cardElevated,
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.tint.primary20,
      }}
    >
      <View className="gap-3 p-4">
        <View className="flex-row items-start justify-end">
          <MenuButton
            accessibilityLabel={t('common.a11y.moreOptions')}
            size="sm"
            onPress={onMenuPress}
            className="-mr-1 -mt-1"
          />
        </View>

        <View style={{ minHeight: theme.size['18'] }}>
          {note.title ? (
            <Text className="mb-1 text-sm font-semibold text-text-primary" numberOfLines={1}>
              {note.title}
            </Text>
          ) : null}
          <Text className="text-sm leading-snug text-text-secondary" numberOfLines={4}>
            {note.body}
          </Text>
        </View>

        <Text className="text-xs text-text-tertiary">{relativeTime}</Text>
      </View>
    </SkinPressable>
  );
}
