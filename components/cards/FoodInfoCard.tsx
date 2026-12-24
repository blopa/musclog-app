import type { TFunction } from 'i18next';
import { Info } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScrollViewInstance } from 'react-native';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { PlatedStatTile } from '@/components/skin/PlatedStatTile';
import { SkinBox } from '@/components/skin/SkinBox';
import { MacrosPizzaChart } from '@/components/theme/MacrosPizzaChart';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';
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
    fiber?: number;
    source?: 'openfood' | 'usda' | 'local' | 'ai' | 'musclog' | 'cnf';
  };
  intuitiveMode?: boolean;
  showName?: boolean;
  showChart?: boolean;
  signed?: boolean;
  reserveActionSpace?: boolean;
  onInfoPress?: () => void;
};

const SIGNED_NUMBERS: Intl.NumberFormatOptions = { signDisplay: 'exceptZero' };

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
  const blur = blurred ? blurFilter(4) : undefined;

  if (isPlated(theme.skin)) {
    return (
      <PlatedStatTile tone={MACRO_TONES[macro]} label={label} value={value} blurred={blurred} />
    );
  }

  return (
    <View className="flex-1 overflow-hidden rounded-control border border-ink/5 bg-bg-tint p-3">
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
  const tone = isPlated(skin) ? skin.tones[MACRO_TONES[macro]] : undefined;

  if (tone) {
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
  showChart = true,
  signed = false,
  reserveActionSpace = false,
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
  const numberOptions = signed ? SIGNED_NUMBERS : undefined;
  const macroGrams = (value: number) =>
    t('common.weightFormatG', {
      value: intuitiveMode ? 0 : formatRoundedDecimal(value, 1, numberOptions),
    });

  const macroTiles = (
    <>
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
    </>
  );

  return (
    <GenericCard variant="raised">
      <View
        testID="food-info-content"
        className="p-5"
        style={reserveActionSpace ? { paddingBottom: theme.spacing.padding['3xl'] } : undefined}
      >
        <View className="mb-4 flex-row items-start justify-between">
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
            {food.category ? (
              <Text className="text-sm text-text-secondary">{food.category}</Text>
            ) : null}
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
                    ...numberOptions,
                    useGrouping: false,
                  })}
            </Text>
            <Text className="text-xs font-semibold text-text-secondary">{unitLabel}</Text>
          </View>
        </View>

        {showChart ? (
          <>
            <ScrollView
              ref={scrollViewRef}
              testID="food-info-macro-carousel"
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
              className="mb-2"
            >
              <View className="flex-none" style={{ width: scrollViewWidth || '100%' }}>
                <View className="flex-row gap-3">{macroTiles}</View>
              </View>

              <View className="flex-none" style={{ width: scrollViewWidth || '100%' }}>
                <SkinBox
                  nested
                  className="flex-row items-center gap-2 rounded-control border border-ink/5 bg-bg-tint p-2"
                  style={{ marginLeft: 2 }}
                >
                  <View className="flex-none">
                    <MacrosPizzaChart
                      protein={food.protein}
                      carbs={food.carbs}
                      fats={food.fat}
                      size={theme.size['16']}
                      showInsight={false}
                    />
                  </View>
                  <View className="min-w-0 flex-1 gap-1">
                    <View className="flex-row items-center justify-between gap-1">
                      <View className="min-w-0 flex-1 flex-row items-center gap-1">
                        <MacroDot macro="protein" />
                        <Text
                          className="min-w-0 flex-1 text-xs text-text-secondary"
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
                        {macroGrams(food.protein)}
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between gap-1">
                      <View className="min-w-0 flex-1 flex-row items-center gap-1">
                        <MacroDot macro="fat" />
                        <Text
                          className="min-w-0 flex-1 text-xs text-text-secondary"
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
                        {macroGrams(food.fat)}
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between gap-1">
                      <View className="min-w-0 flex-1 flex-row items-center gap-1">
                        <MacroDot macro="carbs" />
                        <Text
                          className="min-w-0 flex-1 text-xs text-text-secondary"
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
                        {macroGrams(food.carbs)}
                      </Text>
                    </View>
                  </View>
                </SkinBox>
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
          </>
        ) : (
          <View className="flex-row gap-3">{macroTiles}</View>
        )}

        {food.fiber != null && Math.abs(food.fiber) > 0.05 ? (
          <Text
            className="mt-3 text-center text-xs text-text-secondary"
            style={intuitiveMode ? blurFilter(4) : undefined}
          >
            {t('food.macroValueFormat', {
              value: intuitiveMode ? '0' : formatRoundedDecimal(food.fiber, 1, numberOptions),
              unit: t('common.units.g'),
              label: t('food.macros.fiber'),
            })}
          </Text>
        ) : null}
      </View>
    </GenericCard>
  );
}
