import { LayoutList, MoreVertical, Square } from 'lucide-react-native';
import { BackButton } from 'platework/src/components/BackButton';
import { IconButton } from 'platework/src/components/IconButton';
import { ProgressBar } from 'platework/src/components/ProgressBar';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { isPlated } from 'platework/src/theme/skin';
import { Trans, useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';

export type SessionView = 'inline' | 'guided';

function ViewToggle({
  value,
  onChange,
}: {
  value: SessionView;
  onChange: (value: SessionView) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const options = [
    { value: 'inline' as const, label: t('trainingFlow.inline'), icon: LayoutList },
    { value: 'guided' as const, label: t('trainingFlow.guided'), icon: Square },
  ].map(({ icon: Icon, ...option }) => ({
    ...option,
    icon: (_selected: boolean, color: string) => <Icon size={theme.iconSize.sm} color={color} />,
  }));
  return (
    <SegmentedControl
      variant="pill"
      options={options}
      value={value}
      onValueChange={(next) => onChange(next as SessionView)}
    />
  );
}

export function SessionTopBar({
  title,
  duration,
  done,
  total,
  view,
  onViewChange,
  onPause,
  onMore,
}: {
  title: string;
  duration: string;
  done: number;
  total: number;
  view: SessionView;
  onViewChange: (value: SessionView) => void;
  onPause: () => void;
  onMore: () => void;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { skin } = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(skin);
  const progress = total > 0 ? (done / total) * 100 : 0;
  return (
    <View className="gap-1 border-b border-border-light bg-bg-primary px-2 pb-2 pt-1">
      <View className="flex-row items-center gap-1">
        <BackButton accessibilityLabel={t('trainingFlow.pause')} onPress={onPause} />
        <View className="min-w-0 flex-1">
          <Text
            className="text-base font-semibold text-text-primary"
            numberOfLines={1}
            style={displayFont}
          >
            {title}
          </Text>
          <Text className="text-xs text-text-secondary" numberOfLines={1}>
            <Trans
              i18nKey="common.styledJoinDot"
              values={{
                first: duration,
                second: t('trainingFlow.progress', {
                  done: formatInteger(done),
                  total: formatInteger(total),
                }),
              }}
              components={{
                first: <Text className="font-semibold tabular-nums text-accent-primary" />,
                second: <Text />,
              }}
            />
          </Text>
        </View>
        <IconButton
          icon={MoreVertical}
          accessibilityLabel={t('trainingFlow.actions.more')}
          onPress={onMore}
          size="lg"
          variant={plated ? 'filled' : 'ghost'}
        />
      </View>
      <View className="flex-row items-center gap-3 pl-3">
        <ProgressBar percent={progress} size="sm" className="flex-1" />
        <ViewToggle value={view} onChange={onViewChange} />
      </View>
    </View>
  );
}
