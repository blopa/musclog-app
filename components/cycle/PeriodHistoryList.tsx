import { CalendarHeart } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinPressable } from '@/components/skin/SkinBox';
import { EmptyStateCard } from '@/components/theme/EmptyStateCard';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { CycleHistoryEntry, CyclePeriodDto } from '@/utils/cycle/types';

type PeriodHistoryListProps = {
  periods: CyclePeriodDto[];
  history: CycleHistoryEntry[];
  onEdit: (period: CyclePeriodDto) => void;
  onLogPast: () => void;
};

export function PeriodHistoryList({ periods, history, onEdit, onLogPast }: PeriodHistoryListProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const date = (ms: number) =>
    new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(ms);
  const byStart = new Map(history.map((h) => [h.start, h]));
  const sorted = [...periods].sort((a, b) => b.startDate - a.startDate);

  if (sorted.length === 0) {
    return (
      <EmptyStateCard
        icon={CalendarHeart}
        title={t('cycle.history.empty')}
        description={t('cycle.history.emptyDescription')}
        buttonLabel={t('cycle.actions.logPastPeriod')}
        onButtonPress={onLogPast}
      />
    );
  }

  return (
    <View className="gap-3">
      {sorted.map((period) => {
        const entry = byStart.get(period.startDate);
        const excluded = entry?.status === 'excluded';
        const range =
          period.endDate != null
            ? `${date(period.startDate)} – ${date(period.endDate)}`
            : date(period.startDate);

        let durationChip: string;
        if (period.endKind === 'estimated') {
          durationChip = t('cycle.history.estimatedEnd');
        } else if (period.endKind === 'unknown') {
          durationChip = t('cycle.history.unknownEnd');
        } else if (period.endKind === 'open') {
          durationChip = t('cycle.history.ongoing');
        } else {
          durationChip = t('cycle.history.days', {
            count: entry?.durationDays ?? 0,
            days: formatInteger(entry?.durationDays ?? 0),
          });
        }

        return (
          <SkinPressable
            key={period.id}
            onPress={() => onEdit(period)}
            accessibilityRole="button"
            accessibilityLabel={`${range}. ${t('cycle.history.editHint')}`}
            className="rounded-card border-2 border-ink/5 bg-bg-card p-4"
            style={{ opacity: excluded ? 0.7 : 1 }}
          >
            <Text className="text-base font-semibold text-text-primary">{range}</Text>
            <View className="mt-2 flex-row flex-wrap items-center gap-2">
              <Text
                className="rounded-tag px-2 py-0.5 text-xs font-semibold"
                style={{
                  backgroundColor: theme.colors.rose.brand10,
                  color: theme.colors.rose.brand,
                }}
              >
                {durationChip}
              </Text>
              {entry?.lengthDays != null ? (
                <Text className="text-xs text-text-secondary">
                  {t('cycle.history.cycleLength', {
                    count: entry.lengthDays,
                    days: formatInteger(entry.lengthDays),
                  })}
                </Text>
              ) : null}
            </View>
            {excluded && entry?.reason ? (
              <Text className="mt-2 text-xs text-text-tertiary">
                {t('cycle.history.notUsed', { reason: t(`cycle.history.reason.${entry.reason}`) })}
              </Text>
            ) : null}
            {period.note ? (
              <Text className="mt-2 text-xs text-text-secondary">{period.note}</Text>
            ) : null}
          </SkinPressable>
        );
      })}
    </View>
  );
}
