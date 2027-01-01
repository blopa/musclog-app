import {
  FileText,
  type LucideIcon,
  Plus,
  RotateCcw,
  ScanBarcode,
  Search,
  Sparkles,
} from 'lucide-react-native';
import { TextButton } from 'platework/src/components/TextButton';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { useTheme } from '@/hooks/useTheme';
import { isTextReaderDownloadable } from '@/services/textReader';
import type { PhotoChoiceReason } from '@/utils/photoRouting';

function offNoticeFor(
  canReadLabel: boolean,
  canReadMeal: boolean,
  t: (key: string) => string
): string | null {
  if (!canReadLabel) {
    return t(isTextReaderDownloadable ? 'food.photoChoice.readerOff' : 'food.photoChoice.aiOff');
  }

  if (!canReadMeal) {
    return t('food.photoChoice.mealOff');
  }

  return null;
}

type PhotoChoiceSheetProps = {
  visible: boolean;
  reason: PhotoChoiceReason;
  canReadLabel: boolean;
  canReadMeal: boolean;
  onReadLabel: () => void;
  onReadMeal: () => void;
  onTypeBarcode: () => void;
  onSearchFood: () => void;
  onCreateFood: () => void;
  onRetake: () => void;
  onOpenAiSettings: () => void;
  onClose: () => void;
};

type ChoiceItem = {
  testID: string;
  icon: LucideIcon;
  title: string;
  description?: string;
  onPress: () => void;
};

export function PhotoChoiceSheet({
  visible,
  reason,
  canReadLabel,
  canReadMeal,
  onReadLabel,
  onReadMeal,
  onTypeBarcode,
  onSearchFood,
  onCreateFood,
  onRetake,
  onOpenAiSettings,
  onClose,
}: PhotoChoiceSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const subtitle = (() => {
    switch (reason.kind) {
      case 'unsure':
        return t('food.photoChoice.subtitleUnsure');
      case 'noAi':
        return t('food.photoChoice.subtitleNoAi');
      case 'ocrFailed':
        return t('food.photoChoice.subtitleOcrFailed');
      case 'change':
        return t('food.photoChoice.subtitleChange');
      case 'failed':
        return reason.message;
    }
  })();

  const choices: ChoiceItem[] = [
    ...(canReadLabel
      ? [
          {
            testID: 'photo-choice-label',
            icon: FileText,
            title: t('food.photoChoice.label'),
            description: t('food.photoChoice.labelDescription'),
            onPress: onReadLabel,
          },
        ]
      : []),
    ...(canReadMeal
      ? [
          {
            testID: 'photo-choice-meal',
            icon: Sparkles,
            title: t('food.photoChoice.meal'),
            description: t('food.photoChoice.mealDescription'),
            onPress: onReadMeal,
          },
        ]
      : []),
    {
      testID: 'photo-choice-barcode',
      icon: ScanBarcode,
      title: t('food.photoChoice.barcode'),
      description: t('food.photoChoice.barcodeDescription'),
      onPress: onTypeBarcode,
    },
    {
      testID: 'photo-choice-search',
      icon: Search,
      title: t('food.photoChoice.search'),
      description: t('food.photoChoice.searchDescription'),
      onPress: onSearchFood,
    },
    {
      testID: 'photo-choice-create',
      icon: Plus,
      title: t('food.photoChoice.create'),
      description: t('food.photoChoice.createDescription'),
      onPress: onCreateFood,
    },
    {
      testID: 'photo-choice-retake',
      icon: RotateCcw,
      title: t('food.photoChoice.retake'),
      onPress: onRetake,
    },
  ];

  const items: BottomPopUpMenuItem[] = choices.map((choice) => ({
    testID: choice.testID,
    icon: choice.icon,
    iconColor: theme.colors.text.secondary,
    title: choice.title,
    description: choice.description,
    keepOpenOnPress: true,
    onPress: choice.onPress,
  }));

  const offNotice = offNoticeFor(canReadLabel, canReadMeal, t);

  const footer =
    offNotice === null ? undefined : (
      <View className="gap-2">
        <Text className="text-sm text-text-secondary">{offNotice}</Text>
        <TextButton label={t('food.photoChoice.openAiSettings')} onPress={onOpenAiSettings} />
      </View>
    );

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t('food.photoChoice.title')}
      subtitle={subtitle}
      items={items}
      footer={footer}
    />
  );
}
