import { MenuButton } from 'platework/src/components/MenuButton';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import type { NoteListItemProps } from './noteListItem';

export function NoteRow({ note, relativeTime, onPress, onMenuPress }: NoteListItemProps) {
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
      className="overflow-hidden bg-bg-card active:opacity-80"
      style={{ borderRadius: theme.borderRadius.lg }}
    >
      <View className="flex-row items-start justify-between p-4">
        <View className="min-w-0 flex-1">
          <Text className="mb-1 text-xs text-text-tertiary">{relativeTime}</Text>
          {note.title ? (
            <Text className="mb-0.5 text-sm font-semibold text-text-primary" numberOfLines={1}>
              {note.title}
            </Text>
          ) : null}
          <Text className="text-sm leading-snug text-text-secondary" numberOfLines={2}>
            {note.body}
          </Text>
        </View>
        <View className="shrink-0 pl-2">
          <MenuButton
            accessibilityLabel={t('common.a11y.moreOptions')}
            size="sm"
            onPress={onMenuPress}
            className="-mr-1 -mt-1"
          />
        </View>
      </View>
    </SkinPressable>
  );
}
