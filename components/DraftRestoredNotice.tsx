import { X } from 'lucide-react-native';
import { TextButton } from 'platework/src/components/TextButton';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useDateFnsLocale } from '@/hooks/useDateFnsLocale';
import { formatRelativeTime } from '@/utils/formatRelativeTime';

type DraftRestoredNoticeProps = {
  onStartOver: () => void;
};

export function DraftRestoredNotice({ onStartOver }: DraftRestoredNoticeProps) {
  const { t } = useTranslation();

  return (
    <View className="flex-row flex-wrap items-center justify-between gap-x-4">
      <Text className="text-sm text-text-secondary">{t('common.draft.restored')}</Text>
      <TextButton label={t('common.draft.startOver')} onPress={onStartOver} />
    </View>
  );
}

export function DraftOffer({
  draft,
  compact = false,
}: {
  draft: { availableAt: number | null; resume: () => void; discard: () => void };
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const dateFnsLocale = useDateFnsLocale();
  if (draft.availableAt === null) {
    return null;
  }

  if (compact) {
    return (
      <View
        className="flex-row items-center rounded-full bg-black/80 pl-3.5 pr-2"
        style={{ flexShrink: 1 }}
      >
        <Pressable
          accessibilityRole="button"
          onPress={draft.resume}
          style={{ flexShrink: 1, paddingVertical: 10 }}
        >
          <Text className="text-sm font-semibold text-white" numberOfLines={1}>
            {t('common.draft.resume')}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.draft.discard')}
          onPress={draft.discard}
          style={{ padding: 8 }}
        >
          <X size={16} color="white" />
        </Pressable>
      </View>
    );
  }

  const age = formatRelativeTime(draft.availableAt, {
    t,
    locale: i18n.resolvedLanguage ?? i18n.language,
    dateFnsLocale,
  });
  return (
    <View className="flex-row flex-wrap items-center gap-x-3">
      <TextButton label={t('common.draft.resume')} onPress={draft.resume} />
      {age ? <Text className="text-sm text-text-secondary">{age}</Text> : null}
      <TextButton label={t('common.draft.discard')} onPress={draft.discard} />
    </View>
  );
}
