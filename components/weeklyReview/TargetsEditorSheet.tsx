import { Button } from 'platework/src/components/Button';
import { TextInput } from 'platework/src/components/TextInput';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import type { NutritionTargets } from '@/database/services/NutritionTargetService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';

import { MACRO_LABEL_KEYS } from './NutritionReviewSection';
import {
  readTargetsDraft,
  TARGET_FIELDS,
  type TargetsDraft,
  targetsDraftFrom,
} from './targetsDraft';

export function TargetsEditorSheet({
  initial,
  busy,
  saveFailed,
  onApply,
  onClose,
}: {
  initial: NutritionTargets;
  busy: boolean;
  saveFailed: boolean;
  onApply: (targets: NutritionTargets) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { formatEnergyWithUnit, unitLabel, energyUnit, toDisplay } = useEnergyUnit();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const [draft, setDraft] = useState<TargetsDraft>(() =>
    targetsDraftFrom(initial, locale, energyUnit)
  );
  const reading = readTargetsDraft(draft, locale, energyUnit, initial.totalCalories);

  return (
    <BottomPopUp
      visible
      onClose={() => {
        if (!busy) {
          onClose();
        }
      }}
      title={t('weeklyReview.edit')}
      footer={
        <View className="gap-3">
          <Button
            label={t('weeklyReview.applyTomorrow')}
            disabled={busy || !reading.targets}
            onPress={() => (reading.targets ? onApply(reading.targets) : undefined)}
          />
          <Button label={t('common.cancel')} variant="outline" disabled={busy} onPress={onClose} />
        </View>
      }
    >
      <View className="gap-3 pb-4">
        {TARGET_FIELDS.map((field) => (
          <View key={field} className="gap-1">
            <TextInput
              label={t(MACRO_LABEL_KEYS[field], { unit: unitLabel })}
              value={draft[field]}
              onChangeText={(value) => setDraft({ ...draft, [field]: value })}
              inputMode="decimal"
              keyboardType="numeric"
            />
            {reading.invalid.includes(field) ? (
              <Text accessibilityRole="alert" className="text-xs text-status-error">
                {t(
                  field === 'totalCalories'
                    ? 'weeklyReview.targetsEditor.invalidCalories'
                    : 'weeklyReview.targetsEditor.invalidMacro'
                )}
              </Text>
            ) : null}
          </View>
        ))}
        {reading.macroCalories != null ? (
          <SkinBox
            tone={reading.mismatch ? 'warning' : 'neutral'}
            className={`gap-2 rounded-control p-3 ${reading.mismatch ? 'bg-tint-warning' : 'bg-bg-tint'}`}
          >
            <Text
              accessibilityRole={reading.mismatch ? 'alert' : undefined}
              className="text-sm text-text-secondary"
            >
              {t(
                reading.mismatch
                  ? 'weeklyReview.targetsEditor.mismatch'
                  : 'weeklyReview.targetsEditor.macroTotal',
                { kcal: formatEnergyWithUnit(reading.macroCalories) }
              )}
            </Text>
            {reading.mismatch ? (
              <Button
                label={t('weeklyReview.targetsEditor.useMacroTotal', {
                  kcal: formatEnergyWithUnit(reading.macroCalories),
                })}
                variant="outline"
                size="sm"
                disabled={busy}
                onPress={() =>
                  setDraft({
                    ...draft,
                    totalCalories: String(Math.round(toDisplay(reading.macroCalories ?? 0))),
                  })
                }
              />
            ) : null}
          </SkinBox>
        ) : null}
        {saveFailed ? (
          <Text accessibilityRole="alert" className="text-status-error">
            {t('weeklyReview.error')}
          </Text>
        ) : null}
      </View>
    </BottomPopUp>
  );
}
