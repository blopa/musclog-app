import { useTranslation } from 'react-i18next';

import { BottomPopUp } from '@/components/BottomPopUp';
import { BarcodeImage } from '@/components/nutrition/BarcodeImage';
import type { BarcodeSymbol } from '@/utils/barcodeSymbol';

type FoodBarcodeSheetProps = {
  onClose: () => void;
  title: string;
  symbol: BarcodeSymbol;
};

export function FoodBarcodeSheet({ onClose, title, symbol }: FoodBarcodeSheetProps) {
  const { t } = useTranslation();

  return (
    <BottomPopUp
      visible={true}
      onClose={onClose}
      title={title}
      subtitle={t('food.actions.showBarcodeDesc')}
    >
      <BarcodeImage symbol={symbol} />
    </BottomPopUp>
  );
}
