import { Share2 } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { YearShareCard } from '@/components/yearInReview/YearShareCard';
import type { Units } from '@/constants/settings';
import { useChartCapture } from '@/hooks/useChartCapture';
import { selectShareFields } from '@/utils/yearInReview/shareFields';
import type { YearInReview } from '@/utils/yearInReview/types';

type Props = {
  visible: boolean;
  onClose: () => void;
  review: YearInReview;
  units: Units;
  weightAvailable: boolean;
};

export function YearShareSheet({ visible, onClose, review, units, weightAvailable }: Props) {
  const { t } = useTranslation();
  const { captureRef, isCapturing, captureAndShare } = useChartCapture();
  const [includeWeight, setIncludeWeight] = useState(false);
  const [includeNutrition, setIncludeNutrition] = useState(false);

  const handleClose = () => {
    setIncludeWeight(false);
    setIncludeNutrition(false);
    onClose();
  };

  const fields = selectShareFields(review, {
    includeWeight: weightAvailable && includeWeight,
    includeNutrition: includeNutrition && review.mealsLogged !== null,
  });

  const toggles = [
    ...(weightAvailable && review.weightChangeKg !== null
      ? [
          {
            key: 'weight',
            label: t('yearInReview.includeWeight'),
            value: includeWeight,
            onValueChange: setIncludeWeight,
          },
        ]
      : []),
    ...(review.mealsLogged !== null
      ? [
          {
            key: 'nutrition',
            label: t('yearInReview.includeNutrition'),
            value: includeNutrition,
            onValueChange: setIncludeNutrition,
          },
        ]
      : []),
  ];

  return (
    <BottomPopUp
      visible={visible}
      onClose={handleClose}
      title={t('yearInReview.shareSheetTitle')}
      footer={
        <Button
          label={t('yearInReview.shareAction')}
          icon={Share2}
          variant="accent"
          size="lg"
          width="full"
          loading={isCapturing}
          onPress={() => void captureAndShare(`year-${review.year}`)}
        />
      }
    >
      <View className="gap-4 pb-4">
        <View className="items-center">
          <View className="overflow-hidden rounded-card">
            <YearShareCard captureRef={captureRef} fields={fields} units={units} />
          </View>
        </View>
        {toggles.length > 0 ? (
          <View className="gap-2">
            <ToggleInput items={toggles.map((toggle) => ({ ...toggle, disabled: isCapturing }))} />
            <Text className="text-sm text-text-secondary">{t('yearInReview.shareHint')}</Text>
          </View>
        ) : null}
      </View>
    </BottomPopUp>
  );
}
