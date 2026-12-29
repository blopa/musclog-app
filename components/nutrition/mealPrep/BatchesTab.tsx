import { Box, Check } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ProgressBar } from 'platework/src/components/ProgressBar';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { View } from 'react-native';

import { type PrepBatch, PrepEmpty, PrepItemCard, PrepNote, usePrepFormat } from './mealPrepUi';

type BatchesTabProps = {
  batches: PrepBatch[];
  onLog: (batch: PrepBatch) => void;
  onMenu: (batch: PrepBatch) => void;
};

export function BatchesTab({ batches, onLog, onMenu }: BatchesTabProps) {
  const { t, dateLabel, servings } = usePrepFormat();
  const activeBatches = batches.filter((batch) => !batch.closed && batch.remaining > 0);
  const finishedBatches = batches.filter((batch) => batch.closed || batch.remaining <= 0);
  const renderBatch = (batch: PrepBatch, active: boolean) => {
    const parts = batch.portions.filter((part) => !part.undone).slice(0, 4);
    const showUnassigned = active && batch.unassigned < batch.remaining;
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
        menuLabel={active ? t('meals.prep.batchOptions', { name: batch.name }) : undefined}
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
        {showUnassigned ? (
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
  };

  return (
    <View className="gap-5">
      <View className="gap-3">
        <SectionLabel>{t('meals.prep.batches')}</SectionLabel>
        {activeBatches.length === 0 ? (
          <PrepEmpty
            icon={Box}
            title={t('meals.prep.noBatches')}
            description={t('meals.prep.noBatchHelp')}
          />
        ) : (
          activeBatches.map((batch) => renderBatch(batch, true))
        )}
      </View>
      {finishedBatches.length > 0 ? (
        <View className="gap-3">
          <SectionLabel>{t('meals.prep.history')}</SectionLabel>
          {finishedBatches.map((batch) => renderBatch(batch, false))}
        </View>
      ) : null}
    </View>
  );
}
