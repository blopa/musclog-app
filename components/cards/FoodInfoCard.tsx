import type { TFunction } from 'i18next';
import { Info } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScrollViewInstance } from 'react-native';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { MacrosPizzaChart } from '@/components/theme/MacrosPizzaChart';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
import { fitFontSize } from '@/utils/fitText';
import { isPlated, MACRO_TONES } from '@/utils/skin';

import { GenericCard } from './GenericCard';

type FoodInfoCardProps = {
  food: {
    name: string;
    category: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    source?: 'openfood' | 'usda' | 'local' | 'ai' | 'musclog' | 'cnf';
  };
  intuitiveMode?: boolean;
  showName?: boolean;
  onInfoPress?: () => void;
};

const getSourceText = (
  source: 'openfood' | 'usda' | 'ai' | 'musclog' | 'cnf',
  t: TFunction
): string => {
  switch (source) {
    case 'openfood':
      return t('food.foodDetails.sourceOpenFood');
    case 'usda':
      return t('food.foodDetails.sourceUsda');
    case 'ai':
      return t('food.foodDetails.sourceAi');
    case 'musclog':
      return t('food.foodDetails.sourceMusclog');
    case 'cnf':
      return t('food.foodDetails.sourceCnf');
    default:
      return '';
  }
};

type Macro = keyof typeof MACRO_TONES;

const DISPLAY_GLYPH_RATIO = 0.66;

const MACRO_ACCENT_CLASSES: Record<Macro, string> = {
  protein: 'bg-indigo-500',
  carbs: 'bg-emerald-500',
  fat: 'bg-yellow-500',
};

type MacroTileProps = {
  macro: Macro;
  label: string;
  value: string;
  blurred: boolean;
};

function MacroTile({ macro, label, value, blurred }: MacroTileProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const tone = theme.skin.tones?.[MACRO_TONES[macro]];
  const blur = blurred ? blurFilter(4) : undefined;

  if (isPlated(theme.skin) && tone) {
    const maxSize = theme.typography.fontSize.xl;
    const fontSize =
      width === null
        ? maxSize
        : fitFontSize(value, width / fontScale, maxSize, DISPLAY_GLYPH_RATIO);

    return (
      <SkinSurface
        tone={MACRO_TONES[macro]}
        plate="sm"
        outline="regular"
        tier="rect"
        radius={theme.borderRadius.control}
        style={{ flex: 1 }}
        faceStyle={{
          paddingHorizontal: theme.spacing.padding.sm,
          paddingVertical: theme.spacing.padding.md,
        }}
      >
        <View onLayout={onLayout}>
          <Text className="mb-1 text-xs font-semibold" style={{ color: tone.ink }}>
            {label}
          </Text>
          <Text
            className="tabular-nums"
            numberOfLines={1}
            style={[{ color: tone.ink, fontSize }, displayFont, blur]}
          >
            {value}
          </Text>
        </View>
      </SkinSurface>
    );
  }

  return (
    <View className="flex-1 overflow-hidden rounded-control border border-ink/5 bg-ink/5 p-3">
      <View
        className={`absolute bottom-0 left-0 h-1 w-full opacity-50 ${MACRO_ACCENT_CLASSES[macro]}`}
      />
      <Text className="mb-1 text-xs font-medium text-text-secondary">{label}</Text>
      <Text className="text-xl font-bold text-text-primary" style={blur}>
        {value}
      </Text>
    </View>
  );
}

function MacroDot({ macro }: { macro: Macro }) {
  const { skin } = useTheme();
  const tone = skin.tones?.[MACRO_TONES[macro]];

  if (isPlated(skin) && tone) {
    return (
      <View
        className="h-3 w-3"
        style={{
          backgroundColor: tone.fill,
          borderColor: tone.outline,
          borderWidth: skin.outline.regular,
        }}
      />
    );
  }

  return <View className={`h-2 w-2 rounded-full ${MACRO_ACCENT_CLASSES[macro]}`} />;
}

export function FoodInfoCard({
  food,
  intuitiveMode = false,
  showName = true,
  onInfoPress,
}: FoodInfoCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger, formatRoundedDecimal } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const { width: windowWidth } = useWindowDimensions();
  const displayFont = useDisplayFont();
  const [macroViewIndex, setMacroViewIndex] = useState(0);
  const [scrollViewWidth, setScrollViewWidth] = useState(0);
  const scrollViewRef = useRef<ScrollViewInstance>(null);

  const totalMacros = food.protein + food.carbs + food.fat;
  const proteinPercent = totalMacros > 0 ? (food.protein / totalMacros) * 100 : 0;
  const carbsPercent = totalMacros > 0 ? (food.carbs / totalMacros) * 100 : 0;
  const fatPercent = totalMacros > 0 ? (food.fat / totalMacros) * 100 : 0;
  const plated = isPlated(theme.skin);
  const macroGrams = (value: number) =>
    t('common.weightFormatG', {
      value: intuitiveMode ? 0 : formatRoundedDecimal(value, 1),
    });

  return (
    <GenericCard variant="raised">
      <View className="p-5">
        <View className="mb-6 flex-row items-start justify-between">
          <View className="flex-1 pr-5">
            {showName ? (
              <View className="mb-1 flex-row items-start">
                <Text className="flex-1 text-xl font-semibold text-text-primary">{food.name}</Text>
                {onInfoPress ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('common.a11y.moreInfo')}
                    className="ml-1 mt-1 self-start"
                    onPress={onInfoPress}
                    hitSlop={8}
                  >
                    <Info size={theme.iconSize.sm} color={theme.colors.text.secondary} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            <Text className="text-sm text-text-secondary">{food.category}</Text>
            {food.source === 'openfood' ||
            food.source === 'usda' ||
            food.source === 'ai' ||
            food.source === 'musclog' ||
            food.source === 'cnf' ? (
              <Text className="mt-1 text-xs text-text-tertiary opacity-50">
                {getSourceText(food.source, t)}
              </Text>
            ) : null}
          </View>
          <View className="items-end">
            <Text
              className={`text-4xl text-accent-primary ${plated ? '' : 'font-bold'}`}
              style={[displayFont, intuitiveMode ? blurFilter(8) : undefined]}
            >
              {intuitiveMode
                ? '000'
                : formatEnergy(food.calories, {
                    useGrouping: false,
                  })}
            </Text>
            <Text className="text-xs font-semibold text-text-secondary">{unitLabel}</Text>
          </View>
        </View>

        <ScrollView
          ref={scrollViewRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => {
            const width = e.nativeEvent.layout.width;
            if (width > 0 && width !== scrollViewWidth) {
              setScrollViewWidth(width);
            }
          }}
          onMomentumScrollEnd={(e) => {
            const pageWidth = e.nativeEvent.layoutMeasurement.width;
            const offsetX = e.nativeEvent.contentOffset.x;
            const index = Math.round(offsetX / pageWidth);
            setMacroViewIndex(index);
          }}
          onScroll={(e) => {
            const pageWidth = e.nativeEvent.layoutMeasurement.width;
            const offsetX = e.nativeEvent.contentOffset.x;
            const index = Math.round(offsetX / pageWidth);
            if (index !== macroViewIndex && index >= 0 && index <= 1) {
              setMacroViewIndex(index);
            }
          }}
          scrollEventThrottle={16}
          className="mb-4"
        >
          <View className="flex-none" style={{ width: scrollViewWidth || '100%' }}>
            <View className="mb-2 flex-row gap-3">
              <MacroTile
                macro="protein"
                label={t(windowWidth < 380 ? 'food.macros.proteinShort' : 'food.macros.protein')}
                value={macroGrams(food.protein)}
                blurred={intuitiveMode}
              />
              <MacroTile
                macro="carbs"
                label={t(windowWidth < 380 ? 'food.macros.carbsShort' : 'food.macros.carbs')}
                value={macroGrams(food.carbs)}
                blurred={intuitiveMode}
              />
              <MacroTile
                macro="fat"
                label={t(windowWidth < 380 ? 'food.macros.fatShort' : 'food.macros.fat')}
                value={macroGrams(food.fat)}
                blurred={intuitiveMode}
              />
            </View>
          </View>

          <View className="flex-none" style={{ width: scrollViewWidth || '100%' }}>
            <View
              className="flex-row items-center gap-4 rounded-control border border-ink/5 bg-ink/5 p-3"
              style={{ marginLeft: 2 }}
            >
              <View className="h-24 w-24 flex-none">
                <MacrosPizzaChart
                  protein={food.protein}
                  carbs={food.carbs}
                  fats={food.fat}
                  size={theme.size['20']}
                  showInsight={false}
                />
              </View>
              <View className="flex-1 gap-2">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <MacroDot macro="protein" />
                    <Text
                      className="text-xs text-text-secondary"
                      style={intuitiveMode ? blurFilter(4) : undefined}
                    >
                      {t('food.macros.protein')} (
                      {intuitiveMode ? '0' : formatInteger(Math.round(proteinPercent))}%)
                    </Text>
                  </View>
                  <Text
                    className="text-xs font-semibold text-text-primary"
                    style={intuitiveMode ? blurFilter(4) : undefined}
                  >
                    {t('common.weightFormatG', {
                      value: intuitiveMode ? 0 : formatRoundedDecimal(food.protein, 1),
                    })}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <MacroDot macro="fat" />
                    <Text
                      className="text-xs text-text-secondary"
                      style={intuitiveMode ? blurFilter(4) : undefined}
                    >
                      {t('food.macros.fat')} (
                      {intuitiveMode ? '0' : formatInteger(Math.round(fatPercent))}%)
                    </Text>
                  </View>
                  <Text
                    className="text-xs font-semibold text-text-primary"
                    style={intuitiveMode ? blurFilter(4) : undefined}
                  >
                    {t('common.weightFormatG', {
                      value: intuitiveMode ? 0 : formatRoundedDecimal(food.fat, 1),
                    })}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <MacroDot macro="carbs" />
                    <Text
                      className="text-xs text-text-secondary"
                      style={intuitiveMode ? blurFilter(4) : undefined}
                    >
                      {t('food.macros.carbs')} (
                      {intuitiveMode ? '0' : formatInteger(Math.round(carbsPercent))}%)
                    </Text>
                  </View>
                  <Text
                    className="text-xs font-semibold text-text-primary"
                    style={intuitiveMode ? blurFilter(4) : undefined}
                  >
                    {t('common.weightFormatG', {
                      value: intuitiveMode ? 0 : formatRoundedDecimal(food.carbs, 1),
                    })}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>

        <View className="flex-row justify-center gap-1.5">
          <View
            className="h-1.5 rounded-full"
            style={{
              width: theme.spacing.padding['1half'],
              backgroundColor:
                macroViewIndex === 0 ? theme.colors.text.primary : theme.colors.text.primary20,
            }}
          />
          <View
            className="h-1.5 rounded-full"
            style={{
              width: theme.spacing.padding['1half'],
              backgroundColor:
                macroViewIndex === 1 ? theme.colors.text.primary : theme.colors.text.primary20,
            }}
          />
        </View>
      </View>
    </GenericCard>
  );
}
