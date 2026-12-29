import { Chip } from 'platework/src/components/Chip';
import { ChipScroller } from 'platework/src/components/ChipScroller';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';

export const RIR_QUICK_VALUES = [0, 1, 2, 3] as const;

export function RirQuickPick({
  value,
  disabled,
  onChange,
  testID,
}: {
  value: string | undefined;
  disabled?: boolean;
  onChange: (rir: string) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const selected = value?.trim() ? Number(value) : null;

  return (
    <View className="gap-2" testID={testID}>
      <Text className="text-xs font-semibold text-text-secondary">
        {t('trainingFlow.rirQuickLabel')}
      </Text>
      <ChipScroller>
        {RIR_QUICK_VALUES.map((rir) => {
          const isLast = rir === RIR_QUICK_VALUES[RIR_QUICK_VALUES.length - 1];
          const number = formatInteger(rir, { useGrouping: false });
          return (
            <Chip
              key={rir}
              variant="solid"
              role="radio"
              label={isLast ? `${number}+` : number}
              accessibilityLabel={t(isLast ? 'trainingFlow.rirOrMore' : 'trainingFlow.rir', {
                value: number,
              })}
              selected={selected === rir}
              disabled={disabled}
              testID={`rir-quick-${rir}`}
              onPress={() => onChange(selected === rir ? '' : String(rir))}
            />
          );
        })}
      </ChipScroller>
    </View>
  );
}
