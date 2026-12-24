import { AlertTriangle, Camera, ChevronRight, Edit, Search } from 'lucide-react-native';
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
  onTryAiScan?: () => void;
  onSearchAgain?: () => void;
  onCreateCustom?: () => void;
  isAiEnabled?: boolean;
  searchLabel?: string;
  searchDescription?: string;
  aiScanLabel?: string;
  aiScanDescription?: string;
};

export type FoodNotFoundOptions = Pick<
  FoodNotFoundModalProps,
  | 'onTryAiScan'
  | 'aiScanLabel'
  | 'aiScanDescription'
  | 'onSearchAgain'
  | 'searchLabel'
  | 'searchDescription'
  | 'onCreateCustom'
>;

export function FoodNotFoundModal({
  visible,
  onClose,
  onTryAiScan,
  onSearchAgain,
  onCreateCustom,
  isAiEnabled = true,
  searchLabel,
  searchDescription,
  aiScanLabel,
  aiScanDescription,
}: FoodNotFoundModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isCramped = useIsCramped();
  const showIcons = !isCramped;
  const plated = isPlated(theme.skin);
  const displayFont = useDisplayFont();
  const searchTitle = searchLabel ?? t('nutrition.searchAgain');
  const searchSubtitle = searchDescription ?? t('nutrition.searchAgainDesc');
  const aiTitle = aiScanLabel ?? t('nutrition.tryAICamera');
  const aiSubtitle = aiScanDescription ?? t('nutrition.tryAICameraDesc');
  const platedOptions = [
    ...(isAiEnabled
      ? [
          {
            key: 'ai',
            icon: Camera,
            title: aiTitle,
            description: aiSubtitle,
            action: onTryAiScan,
            featured: true,
          },
        ]
      : []),
    {
      key: 'search',
      icon: Search,
      title: searchTitle,
      description: searchSubtitle,
      action: onSearchAgain,
      featured: false,
    },
    {
      key: 'custom',
      icon: Edit,
      title: t('nutrition.createCustom'),
      description: t('nutrition.createCustomDesc'),
      action: onCreateCustom,
      featured: false,
    },
  ];

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t('nutrition.foodNotFound')}
      subtitle={t(
        'nutrition.foodNotFoundDescription',
        "We couldn't find this item in our database. What would you like to do?"
      )}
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
      maxHeight="60%"
    >
      {plated ? (
        <View className="gap-3 p-2">
          {platedOptions.map((option, index) => (
            <PlatedOptionCard
              key={option.key}
              index={index}
              selected={option.featured}
              accessibilityRole="button"
              onPress={() => {
                option.action?.();
                onClose();
              }}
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
          ))}
        </View>
      ) : (
        <View className="gap-3 p-2">
          {isAiEnabled ? (
            <Pressable
              onPress={() => {
                onTryAiScan?.();
                onClose();
              }}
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
                    <Camera size={theme.iconSize.xl} color={theme.colors.text.onAccent} />
                  </View>
                ) : null}
                <View className="min-w-0 flex-1">
                  <Text
                    className="text-lg font-semibold"
                    style={{ color: theme.colors.text.onAccent }}
                  >
                    {aiTitle}
                  </Text>
                  <Text className="text-xs" style={{ color: theme.colors.text.onAccent }}>
                    {aiSubtitle}
                  </Text>
                </View>
                <ChevronIndicator
                  icon={ChevronRight}
                  size={theme.iconSize.md}
                  color={theme.colors.text.onAccent}
                />
              </View>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => {
              onSearchAgain?.();
              onClose();
            }}
            className="flex-row items-center gap-4 rounded-card border border-border-default bg-bg-tint p-4"
          >
            {showIcons ? (
              <View className="h-12 w-12 items-center justify-center rounded-control bg-bg-tint">
                <Search size={theme.iconSize.md} color={theme.colors.accent.primary} />
              </View>
            ) : null}
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-semibold text-text-primary">{searchTitle}</Text>
              <Text className="text-xs text-text-secondary">{searchSubtitle}</Text>
            </View>
            <ChevronIndicator
              icon={ChevronRight}
              size={theme.iconSize.md}
              color={theme.colors.text.secondary}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              onCreateCustom?.();
              onClose();
            }}
            className="flex-row items-center gap-4 rounded-card border border-border-default bg-bg-tint p-4"
          >
            {showIcons ? (
              <View className="h-12 w-12 items-center justify-center rounded-control bg-bg-tint">
                <Edit size={theme.iconSize.md} color={theme.colors.accent.primary} />
              </View>
            ) : null}
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-semibold text-text-primary">
                {t('nutrition.createCustom')}
              </Text>
              <Text className="text-xs text-text-secondary">{t('nutrition.createCustomDesc')}</Text>
            </View>
            <ChevronIndicator
              icon={ChevronRight}
              size={theme.iconSize.md}
              color={theme.colors.text.secondary}
            />
          </Pressable>
        </View>
      )}
    </BottomPopUpMenu>
  );
}
