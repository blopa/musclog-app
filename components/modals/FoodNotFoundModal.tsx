import type { LucideIcon } from 'lucide-react-native';
import { AlertTriangle, Camera, ChevronRight, Plus, RefreshCw, Search } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { PlatedOptionCard, PlatedOptionTile } from '@/components/skin/PlatedOptionRow';
import { Sticker } from '@/components/skin/Sticker';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import type { MissingProduct } from '@/hooks/useBarcodeLookup';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type MissingProductProps =
  | (Exclude<MissingProduct, { kind: 'lookupFailed' }> & { onRetry?: undefined })
  | (Extract<MissingProduct, { kind: 'lookupFailed' }> & { onRetry?: () => void });

type FoodNotFoundModalProps = MissingProductProps & {
  visible: boolean;
  onClose: () => void;
  onReadLabel?: () => void;
  onSearchByName?: () => void;
  onCreateCustom?: () => void;
};

const MISSING_PRODUCT_COPY = {
  noBarcodeInPhoto: {
    titleKey: 'food.aiCamera.noBarcodeFound',
    subtitleKey: 'nutrition.noBarcodeDescription',
  },
  notFound: {
    titleKey: 'nutrition.foodNotFound',
    subtitleKey: 'nutrition.foodNotFoundDescription',
  },
  lookupFailed: {
    titleKey: 'nutrition.lookupFailedTitle',
    subtitleKey: 'nutrition.lookupFailedDescription',
  },
} as const satisfies Record<MissingProduct['kind'], { titleKey: string; subtitleKey: string }>;

type FoodNotFoundOption = {
  key: string;
  icon: LucideIcon;
  title: string;
  description: string;
  closesSheet: boolean;
  action?: () => void;
};

export function FoodNotFoundModal({
  visible,
  onClose,
  kind,
  barcode,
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

  const copy = MISSING_PRODUCT_COPY[kind];

  const retryOption: FoodNotFoundOption[] = onRetry
    ? [
        {
          key: 'retry',
          icon: RefreshCw,
          title: t('common.tryAgain'),
          description: t('nutrition.tryAgainDesc'),
          closesSheet: false,
          action: onRetry,
        },
      ]
    : [];

  const options: FoodNotFoundOption[] = [
    ...retryOption,
    ...(onReadLabel
      ? [
          {
            key: 'label',
            icon: Camera,
            title: t('nutrition.readLabel'),
            description: t('nutrition.readLabelDesc'),
            closesSheet: true,
            action: onReadLabel,
          },
        ]
      : []),
    {
      key: 'search',
      icon: Search,
      title: t('food.addFoodItemToMeal.searchByName'),
      description: t('food.addFoodItemToMeal.searchByNameDesc'),
      closesSheet: true,
      action: onSearchByName,
    },
    {
      key: 'custom',
      icon: Plus,
      title: t('nutrition.createCustom'),
      description: t('nutrition.createCustomDesc'),
      closesSheet: true,
      action: onCreateCustom,
    },
  ];
  const featuredKey = retryOption[0]?.key ?? (onReadLabel ? 'label' : undefined);

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t(copy.titleKey)}
      subtitle={t(copy.subtitleKey)}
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
          const press = () => {
            option.action?.();
            if (option.closesSheet) {
              onClose();
            }
          };

          if (plated) {
            return (
              <PlatedOptionCard
                key={option.key}
                index={index}
                selected={featured}
                accessibilityRole="button"
                onPress={press}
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

          const variant = featured
            ? {
                rowStyle: { backgroundColor: theme.colors.accent.primary },
                tileClassName:
                  'h-12 w-12 items-center justify-center rounded-control bg-text-always-white/20',
                iconSize: theme.iconSize.xl,
                iconColor: theme.colors.text.onAccent,
                titleClassName: 'text-lg font-semibold',
                titleStyle: { color: theme.colors.text.onAccent },
                descriptionClassName: 'text-xs',
                descriptionStyle: { color: theme.colors.text.onAccent },
                chevronColor: theme.colors.text.onAccent,
              }
            : {
                rowStyle: undefined,
                tileClassName: 'h-12 w-12 items-center justify-center rounded-control bg-bg-tint',
                iconSize: theme.iconSize.md,
                iconColor: theme.colors.accent.primary,
                titleClassName: 'text-lg font-semibold text-text-primary',
                titleStyle: undefined,
                descriptionClassName: 'text-xs text-text-secondary',
                descriptionStyle: undefined,
                chevronColor: theme.colors.text.secondary,
              };

          return (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              onPress={press}
              className={
                featured
                  ? 'overflow-hidden rounded-card'
                  : 'rounded-card border border-border-default bg-bg-tint'
              }
            >
              <View className="flex-row items-center gap-4 p-4" style={variant.rowStyle}>
                {showIcons ? (
                  <View className={variant.tileClassName}>
                    <option.icon size={variant.iconSize} color={variant.iconColor} />
                  </View>
                ) : null}
                <View className="min-w-0 flex-1">
                  <Text className={variant.titleClassName} style={variant.titleStyle}>
                    {option.title}
                  </Text>
                  <Text className={variant.descriptionClassName} style={variant.descriptionStyle}>
                    {option.description}
                  </Text>
                </View>
                <ChevronIndicator
                  icon={ChevronRight}
                  size={theme.iconSize.md}
                  color={variant.chevronColor}
                />
              </View>
            </Pressable>
          );
        })}
      </View>
    </BottomPopUpMenu>
  );
}
