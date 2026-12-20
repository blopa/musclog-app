import { Box, Check } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/theme/Button';
import { ProgressBar } from '@/components/theme/ProgressBar';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { SegmentedControl } from '@/components/theme/SegmentedControl';

import { type PrepBatch, PrepEmpty, PrepItemCard, PrepNote, usePrepFormat } from './mealPrepUi';

export type BatchFilter = 'active' | 'history';

type BatchesTabProps = {
  batches: PrepBatch[];
  filter: BatchFilter;
  onFilterChange: (filter: BatchFilter) => void;
  onLog: (batch: PrepBatch) => void;
  onMenu: (batch: PrepBatch) => void;
};

export function BatchesTab({ batches, filter, onFilterChange, onLog, onMenu }: BatchesTabProps) {
  const { t, dateLabel, servings } = usePrepFormat();
  const active = filter === 'active';
  const shown = batches.filter((batch) =>
    active ? !batch.closed && batch.remaining > 0 : batch.closed || batch.remaining <= 0
  );

  return (
    <View className="gap-5">
      <SegmentedControl
        variant="pill"
        value={filter}
        onValueChange={(value) => onFilterChange(value as BatchFilter)}
        options={[
          { value: 'active', label: t('meals.prep.batches') },
          { value: 'history', label: t('meals.prep.history') },
        ]}
      />
      {shown.length === 0 ? (
        <PrepEmpty
          icon={Box}
          title={active ? t('meals.prep.noBatches') : t('meals.prep.noBatchHistory')}
          description={active ? t('meals.prep.noBatchHelp') : t('meals.prep.historyHelp')}
        />
      ) : (
        shown.map((batch) => {
          const parts = batch.portions.filter((part) => !part.undone).slice(0, 4);
          return (
            <PrepItemCard
              key={batch.id}
              testID={`batch-${batch.id}`}
              icon={Box}
              title={batch.name}
              subtitle={t('meals.prep.batchDescription', {
                date: dateLabel(batch.cookedOn),
                servings: servings(batch.servings),
              })}
              menuLabel={t('meals.prep.batchOptions', { name: batch.name })}
              onMenuPress={active ? () => onMenu(batch) : undefined}
            >
              <View className="gap-2">
                <SectionLabel>
                  {t('meals.prep.servingsLeft', { servings: servings(batch.remaining) })}
                </SectionLabel>
                <ProgressBar
                  size="sm"
                  percent={(100 * batch.remaining) / Math.max(batch.servings, 0.01)}
                />
              </View>
              {batch.note ? <PrepNote>{batch.note}</PrepNote> : null}
              {active && batch.unassigned < batch.remaining ? (
                <PrepNote>
                  {t('meals.prep.unassigned', { servings: servings(batch.unassigned) })}
                </PrepNote>
              ) : null}
              {active ? (
                <Button
                  label={t('meals.prep.logPortion')}
                  icon={Check}
                  size="sm"
                  variant="gradientCta"
                  width="full"
                  disabled={batch.unassigned <= 0}
                  onPress={() => onLog(batch)}
                />
              ) : null}
              {parts.length > 0 ? (
                <View className="gap-1">
                  <SectionLabel>{t('meals.prep.batchHistory')}</SectionLabel>
                  {parts.map((part) => (
                    <PrepNote key={part.id}>
                      {[
                        part.date ? dateLabel(part.date) : '',
                        servings(part.servings),
                        part.kind === 'logged'
                          ? t('meals.prep.portionLogged')
                          : t('meals.prep.portionDiscarded'),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </PrepNote>
                  ))}
                </View>
              ) : null}
            </PrepItemCard>
          );
        })
      )}
    </View>
  );
}
