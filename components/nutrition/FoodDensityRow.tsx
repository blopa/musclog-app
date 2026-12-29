import { Chip } from 'platework/src/components/Chip';
import { ChipScroller } from 'platework/src/components/ChipScroller';
import { NumericTextField } from 'platework/src/components/NumericTextField';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { VOLUME_UNIT_LABEL_KEYS } from '@/utils/foodAmountEntry';
import { DENSITY_REFERENCES } from '@/utils/foodDensity';
import type { VolumeUnit } from '@/utils/foodVolume';

export type FoodDensityRowProps = {
  volumeUnit: VolumeUnit;
  foodName: string;
  massUnitLabel: string;
  densityKnown: boolean;
  densityText: string;
  densityInvalid: boolean;
  onDensityText: (raw: string) => void;
  onReference: (gramsPerMl: number) => void;
};

export function FoodDensityRow({
  volumeUnit,
  foodName,
  massUnitLabel,
  densityKnown,
  densityText,
  densityInvalid,
  onDensityText,
  onReference,
}: FoodDensityRowProps) {
  const theme = useTheme();
  const infoInk = useSkinInk('info');
  const { t } = useTranslation();
  const [showReferences, setShowReferences] = useState(false);

  const textStyle = {
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.text.secondary,
  };
  const boxTextStyle = { ...textStyle, color: infoInk ?? textStyle.color };

  return (
    <SkinBox
      tone="info"
      style={{
        gap: theme.spacing.gap.sm,
        padding: theme.spacing.padding.md,
        borderRadius: theme.borderRadius.control,
        backgroundColor: theme.colors.background.tint,
      }}
    >
      <Text style={{ ...boxTextStyle, color: infoInk ?? theme.colors.text.primary }}>
        {t('food.density.question', {
          unit: t(VOLUME_UNIT_LABEL_KEYS[volumeUnit]),
          food: foodName,
        })}
      </Text>
      <View className="flex-row flex-wrap items-center gap-3">
        <View className="grow basis-[96px]">
          <NumericTextField
            value={densityText}
            onChangeText={onDensityText}
            accessibilityLabel={t('food.density.inputLabel', {
              unit: t(VOLUME_UNIT_LABEL_KEYS[volumeUnit]),
              food: foodName,
              massUnit: massUnitLabel,
            })}
            size="cell"
            invalid={densityInvalid}
            testID="density-input"
          />
        </View>
        <Text style={boxTextStyle}>{massUnitLabel}</Text>
        <Chip
          label={t('food.density.like')}
          role="button"
          selected={showReferences}
          onPress={() => setShowReferences((open) => !open)}
          testID="density-like"
        />
      </View>
      {densityInvalid ? (
        <Text style={{ ...boxTextStyle, color: infoInk ?? theme.colors.status.error }}>
          {t('food.density.invalid')}
        </Text>
      ) : null}
      {!densityKnown ? <Text style={boxTextStyle}>{t('food.density.estimated')}</Text> : null}
      {showReferences ? (
        <View accessibilityLabel={t('food.density.likeTitle')} className="gap-2">
          <Text style={boxTextStyle}>{t('food.density.likeTitle')}</Text>
          <ChipScroller>
            {DENSITY_REFERENCES.map((reference) => (
              <Chip
                key={reference.key}
                label={t(reference.labelKey)}
                role="button"
                onPress={() => {
                  onReference(reference.gramsPerMl);
                  setShowReferences(false);
                }}
                testID={`density-reference-${reference.key}`}
              />
            ))}
          </ChipScroller>
        </View>
      ) : null}
    </SkinBox>
  );
}
