import {
  CircleCheck,
  Download,
  Lightbulb,
  type LucideIcon,
  ScanLine,
  ScanText,
} from 'lucide-react-native';
import { StatStrip } from 'platework/src/components/StatStrip';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ENERGY_TONE, MACRO_TONES } from '@/constants/macroTones';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import {
  LABEL_TILES,
  type LabelReading,
  type LabelStatus,
  type LabelTile,
} from '@/utils/liveLabel';

const MACRO_LABEL_KEYS = {
  protein: 'food.macros.protein',
  carbs: 'food.macros.carbs',
  fat: 'food.macros.fat',
} as const;

const STATUS_COPY: Record<LabelStatus['kind'], { messageKey: string; Icon: LucideIcon }> = {
  preparing: { messageKey: 'food.aiCamera.liveLabel.preparing', Icon: Download },
  point: { messageKey: 'food.aiCamera.liveLabel.point', Icon: ScanText },
  looking: { messageKey: 'food.aiCamera.liveLabel.looking', Icon: ScanLine },
  unchecked: { messageKey: 'food.aiCamera.liveLabel.unchecked', Icon: ScanLine },
  checked: { messageKey: 'food.aiCamera.liveLabel.checked', Icon: CircleCheck },
  checkedPerServing: {
    messageKey: 'food.aiCamera.liveLabel.checkedPerServing',
    Icon: CircleCheck,
  },
  stuck: { messageKey: 'food.aiCamera.liveLabel.stuck', Icon: Lightbulb },
  stuckPartial: { messageKey: 'food.aiCamera.liveLabel.stuckPartial', Icon: Lightbulb },
};

const STUCK_WITH_AI_KEY = 'food.aiCamera.liveLabel.stuckAi';

export function LiveLabelStatusLine({ status, isAi }: { status: LabelStatus; isAi: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { unitLabel } = useEnergyUnit();
  const { messageKey, Icon } = STATUS_COPY[status.kind];
  const isChecked = status.kind === 'checked' || status.kind === 'checkedPerServing';
  const color = isChecked ? theme.colors.accent.primary : theme.colors.text.alwaysWhite;
  const missing =
    status.kind === 'looking'
      ? status.missing
          .map((value) => (value === 'kcal' ? unitLabel : t(MACRO_LABEL_KEYS[value])))
          .join(', ')
      : undefined;

  return (
    <View
      accessibilityLiveRegion="polite"
      className="min-h-10 flex-row items-center justify-center gap-2 px-2"
    >
      <Icon size={theme.iconSize.md} color={color} />
      <Text className="shrink text-center text-sm font-semibold drop-shadow-md" style={{ color }}>
        {t(status.kind === 'stuck' && isAi ? STUCK_WITH_AI_KEY : messageKey, { missing })}
      </Text>
    </View>
  );
}

export function LiveLabelTiles({
  reading: { values, checked },
  size,
}: {
  reading: LabelReading;
  size: 'md' | 'lg';
}) {
  const { t } = useTranslation();
  const { unitLabel, toDisplay } = useEnergyUnit();
  const { formatDecimal, formatInteger } = useFormatAppNumber();

  const tile = (key: LabelTile) => {
    const value = values[key];
    const isEnergy = key === 'kcal';
    const shown = () => {
      if (value === undefined) {
        return '—';
      }

      return isEnergy ? formatInteger(Math.round(toDisplay(value))) : formatDecimal(value, 1);
    };

    const tone = isEnergy ? ENERGY_TONE : MACRO_TONES[key];

    return {
      key,
      label: isEnergy ? unitLabel : t(MACRO_LABEL_KEYS[key]),
      value: shown(),
      unit: isEnergy || value === undefined ? undefined : 'g',
      plateTone: value === undefined ? undefined : tone,
      blurStyle: checked ? undefined : { opacity: 0.6 },
    };
  };

  return <StatStrip size={size} items={LABEL_TILES.map(tile)} />;
}
