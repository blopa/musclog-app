import { AlertTriangle, Camera, ChevronRight, Edit, RotateCw, Search } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { PlatedOptionCard, PlatedOptionTile } from '@/components/skin/PlatedOptionRow';
import { Sticker } from '@/components/skin/Sticker';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type FoodNotFoundModalProps = {
  visible: boolean;
  onClose: () => void;
  barcode?: string;
  lookupFailed?: boolean;
  onRetry?: () => void;
  onReadLabel?: () => void;
  onSearchByName?: () => void;
  onCreateCustom?: () => void;
};

export function FoodNotFoundModal({
  visible,
  onClose,
  barcode,
  lookupFailed = false,
  onRetry,
  onReadLabel,
  onSearchByName,
  onCreateCustom,
}: FoodNotFoundModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isCramped = useIsCramped();
  const showIcons = !isCramped;
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();

  const missingCopy = barcode
    ? { title: t('nutrition.foodNotFound'), subtitle: t('nutrition.foodNotFoundDescription') }
    : { title: t('food.aiCamera.noBarcodeFound'), subtitle: t('nutrition.noBarcodeDescription') };
  const copy = lookupFailed
    ? { title: t('nutrition.lookupFailedTitle'), subtitle: t('nutrition.lookupFailedDescription') }
    : missingCopy;

  const thenClose = (action?: () => void) => () => {
    action?.();
    onClose();
  };

  // Retrying must not close: closing clears the barcode the retry has just set.
  const retryOption =
    lookupFailed && onRetry
      ? [
          {
            key: 'retry',
            icon: RotateCw,
            title: t('common.tryAgain'),
            description: t('nutrition.tryAgainDesc'),
            onPress: onRetry,
          },
        ]
      : [];

  const options = [
    ...retryOption,
    ...(onReadLabel
      ? [
          {
            key: 'label',
            icon: Camera,
            title: t('nutrition.readLabel'),
            description: t('nutrition.readLabelDesc'),
            onPress: thenClose(onReadLabel),
          },
        ]
      : []),
    {
      key: 'search',
      icon: Search,
      title: t('food.addFoodItemToMeal.searchByName'),
      description: t('food.addFoodItemToMeal.searchByNameDesc'),
      onPress: thenClose(onSearchByName),
    },
    {
      key: 'custom',
      icon: Edit,
      title: t('nutrition.createCustom'),
      description: t('nutrition.createCustomDesc'),
      onPress: thenClose(onCreateCustom),
    },
  ];
  const featuredKey = [...retryOption, ...(onReadLabel ? [{ key: 'label' }] : [])][0]?.key;

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={copy.title}
      subtitle={copy.subtitle}
      headerIcon={
        plated ? (
          <Sticker tone="orange" tilt={-6} size={56}>
            {(ink) => <AlertTriangle size={theme.iconSize.xl} color={ink} />}
          </Sticker>
        ) : (
          <View className="size-16 items-center justify-center rounded-full bg-tint-warning">
            <AlertTriangle size={theme.iconSize['2xl']} color={theme.colors.status.warning} />
          </View>
        )
      }
      maxHeight="85%"
    >
      <View className="gap-3 p-2">
        {barcode ? (
          <View className="items-center gap-1 pb-2">
            <Text className="text-xs text-text-secondary">{t('nutrition.barcodeLabel')}</Text>
            <Text
              selectable
              numberOfLines={3}
              className="text-center text-2xl font-semibold tabular-nums text-text-primary"
            >
              {barcode}
            </Text>
          </View>
        ) : null}

        {options.map((option, index) => {
          const featured = option.key === featuredKey;

          if (plated) {
            return (
              <PlatedOptionCard
                key={option.key}
                index={index}
                selected={featured}
                accessibilityRole="button"
                onPress={option.onPress}
              >
                {({ ink, inkSoft }) => (
                  <>
                    {showIcons ? <PlatedOptionTile index={index} icon={option.icon} /> : null}
                    <View className="min-w-0 flex-1">
                      <Text className="text-lg font-bold" style={[displayFont, { color: ink }]}>
                        {option.title}
                      </Text>
                      <Text className="text-xs" style={{ color: inkSoft }}>
                        {option.description}
                      </Text>
                    </View>
                    <ChevronIndicator icon={ChevronRight} size={theme.iconSize.md} color={ink} />
                  </>
                )}
              </PlatedOptionCard>
            );
          }

          if (featured) {
            return (
              <Pressable
                key={option.key}
                accessibilityRole="button"
                onPress={option.onPress}
                className="overflow-hidden rounded-card"
              >
                <View
                  style={{
                    backgroundColor: theme.colors.accent.primary,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 16,
                    padding: 16,
                  }}
                >
                  {showIcons ? (
                    <View className="h-12 w-12 items-center justify-center rounded-control bg-text-always-white/20">
                      <option.icon size={theme.iconSize.xl} color={theme.colors.text.onAccent} />
                    </View>
                  ) : null}
                  <View className="min-w-0 flex-1">
                    <Text
                      className="text-lg font-semibold"
                      style={{ color: theme.colors.text.onAccent }}
                    >
                      {option.title}
                    </Text>
                    <Text className="text-xs" style={{ color: theme.colors.text.onAccent }}>
                      {option.description}
                    </Text>
                  </View>
                  <ChevronIndicator
                    icon={ChevronRight}
                    size={theme.iconSize.md}
                    color={theme.colors.text.onAccent}
                  />
                </View>
              </Pressable>
            );
          }

          return (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              onPress={option.onPress}
              className="flex-row items-center gap-4 rounded-card border border-border-default bg-bg-tint p-4"
            >
              {showIcons ? (
                <View className="h-12 w-12 items-center justify-center rounded-control bg-bg-tint">
                  <option.icon size={theme.iconSize.md} color={theme.colors.accent.primary} />
                </View>
              ) : null}
              <View className="min-w-0 flex-1">
                <Text className="text-lg font-semibold text-text-primary">{option.title}</Text>
                <Text className="text-xs text-text-secondary">{option.description}</Text>
              </View>
              <ChevronIndicator
                icon={ChevronRight}
                size={theme.iconSize.md}
                color={theme.colors.text.secondary}
              />
            </Pressable>
          );
        })}
      </View>
    </BottomPopUpMenu>
  );
}
