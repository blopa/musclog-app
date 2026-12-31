import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BottomPopUp } from '@/components/BottomPopUp';
import type { BarcodeSymbol } from '@/utils/barcodeSymbol';

const QUIET_ZONE_MODULES = 11;
const BAR_HEIGHT = 140;

type FoodBarcodeSheetProps = {
  onClose: () => void;
  title: string;
  symbol: BarcodeSymbol;
};

export function FoodBarcodeSheet({ onClose, title, symbol }: FoodBarcodeSheetProps) {
  const { t } = useTranslation();
  const width = symbol.modules.length + QUIET_ZONE_MODULES * 2;
  const bars = [...symbol.modules.matchAll(/1+/g)]
    .map(
      ({ 0: run, index }) =>
        `M${index + QUIET_ZONE_MODULES} 0h${run.length}v${BAR_HEIGHT}h-${run.length}z`
    )
    .join('');

  return (
    <BottomPopUp
      visible={true}
      onClose={onClose}
      title={title}
      subtitle={t('food.actions.showBarcodeDesc')}
    >
      <View
        accessible={true}
        accessibilityRole="image"
        accessibilityLabel={symbol.digits}
        className="items-center gap-2 rounded-card py-4"
        style={{ backgroundColor: '#ffffff' }}
      >
        <Svg
          width="100%"
          height={BAR_HEIGHT}
          viewBox={`0 0 ${width} ${BAR_HEIGHT}`}
          preserveAspectRatio="none"
        >
          <Path d={bars} fill="#000000" />
        </Svg>
        <Text className="text-lg font-semibold tabular-nums" style={{ color: '#000000' }}>
          {symbol.digits}
        </Text>
      </View>
    </BottomPopUp>
  );
}
