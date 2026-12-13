import { Layers, Tag } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView as RNScrollView, Text, View } from 'react-native';
import { ScrollView as GHScrollView } from 'react-native-gesture-handler';

import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import type { FoodLabels } from '@/database/models/Food';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

import {
  hasNutritionQualityData,
  normalizeNutritionQualityScore,
  type NutritionQualityInput,
  type NutritionQualityScore,
} from './nutritionQuality';

type NutritionQualityDataProps = {
  nutriScore?: NutritionQualityInput['nutriScore'];
  ecoScore?: NutritionQualityInput['ecoScore'];
  novaGroup?: number;
  labels?: NutritionQualityInput['labels'];
};

// iOS: RNGH ScrollView fights SwipeToReturnWrapper's pan gesture; RN's native UIScrollView wins correctly.
const ScrollView = Platform.OS === 'ios' ? RNScrollView : GHScrollView;

const GRADE_COLORS: Record<string, { bg: string; text: string }> = {
  a: { bg: '#038141', text: '#ffffff' },
  b: { bg: '#85BB2F', text: '#ffffff' },
  c: { bg: '#FECB02', text: '#1a1a1a' },
  d: { bg: '#EE8100', text: '#ffffff' },
  e: { bg: '#E63312', text: '#ffffff' },
};

const NOVA_COLORS: Record<number, { bg: string; text: string }> = {
  1: { bg: '#038141', text: '#ffffff' },
  2: { bg: '#85BB2F', text: '#ffffff' },
  3: { bg: '#EE8100', text: '#ffffff' },
  4: { bg: '#E63312', text: '#ffffff' },
};

const LABEL_KEYS: { key: keyof FoodLabels; translationKey: string }[] = [
  { key: 'organic', translationKey: 'food.logDetails.labelOrganic' },
  { key: 'vegan', translationKey: 'food.logDetails.labelVegan' },
  { key: 'vegetarian', translationKey: 'food.logDetails.labelVegetarian' },
  { key: 'palmOilFree', translationKey: 'food.logDetails.labelPalmOilFree' },
  { key: 'fairTrade', translationKey: 'food.logDetails.labelFairTrade' },
  { key: 'highProtein', translationKey: 'food.logDetails.labelHighProtein' },
  { key: 'highFiber', translationKey: 'food.logDetails.labelHighFiber' },
];

function RetroGradeBadge({
  size,
  borderRadius,
  backgroundColor,
  strong = false,
  tilt,
  children,
}: {
  size: number;
  borderRadius: number;
  backgroundColor: string;
  strong?: boolean;
  tilt?: number;
  children: ReactNode;
}) {
  const { skin } = useTheme();

  if (!isPlated(skin)) {
    return null;
  }

  const offset = skin.plateOffset.sm;

  return (
    <View
      style={[
        {
          position: 'relative',
          width: size + offset,
          height: size + offset,
          paddingRight: offset,
          paddingBottom: offset,
        },
        tilt ? { transform: [{ rotate: `${tilt}deg` }] } : undefined,
      ]}
    >
      {/* No shadow and no `elevation`: this badge renders inside FoodNutritionSectionCard's
          collapsed accordion, whose fade overlay hides clipped content by painting over it.
          Android composites elevated views in a separate Z pass that can paint above that
          later, non-elevated overlay. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: offset,
          left: offset,
          right: 0,
          bottom: 0,
          borderRadius,
          backgroundColor: skin.tones.dark.plate,
        }}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius,
          backgroundColor,
          borderWidth: strong ? skin.outline.strong : skin.outline.regular,
          borderColor: skin.outlineColor,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {children}
      </View>
    </View>
  );
}

function ScoreCard({
  label,
  score,
  tilt,
}: {
  label: string;
  score: NutritionQualityScore;
  tilt?: number;
}) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  const colors = GRADE_COLORS[score.toLowerCase()] ?? { bg: '#6B8070', text: '#ffffff' };
  const letter = score.toUpperCase();

  return (
    <SkinBox
      className="flex-1 items-center rounded-card py-4"
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.background.ink5,
      }}
    >
      <Text
        className="mb-4 text-xs font-semibold text-text-secondary"
        style={plated ? displayFont : undefined}
      >
        {label}
      </Text>
      {plated ? (
        <RetroGradeBadge size={68} borderRadius={14} backgroundColor={colors.bg} strong tilt={tilt}>
          <Text
            style={[
              { color: colors.text, fontWeight: '700', fontSize: 38, lineHeight: 44 },
              displayFont,
            ]}
          >
            {letter}
          </Text>
        </RetroGradeBadge>
      ) : (
        <View
          style={{
            backgroundColor: colors.bg,
            width: 68,
            height: 68,
            borderRadius: 18,
            alignItems: 'center',
            justifyContent: 'center',
            // No shadow and no `elevation`: this badge renders inside FoodNutritionSectionCard's
            // collapsed accordion, whose fade overlay hides clipped content by painting over it.
            // Android composites elevated views in a separate Z pass that can paint above that
            // later, non-elevated overlay.
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 38, lineHeight: 44 }}>
            {letter}
          </Text>
        </View>
      )}
    </SkinBox>
  );
}

function NovaRow({ group, description }: { group: number; description: string }) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  const { t } = useTranslation();
  const colors = NOVA_COLORS[group] ?? { bg: '#6B8070', text: '#ffffff' };

  return (
    <SkinBox
      className="flex-row items-center gap-3 rounded-card px-4 py-3"
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.background.ink5,
      }}
    >
      <Sticker
        tone="cyan"
        size={40}
        tilt={-2}
        flatClassName="h-10 w-10 items-center justify-center rounded-control"
        flatStyle={{ backgroundColor: theme.colors.background.ink5 }}
        flatInk={theme.colors.text.secondary}
      >
        {(ink) => <Layers size={18} color={ink} />}
      </Sticker>

      <Text
        className="text-xs font-semibold leading-tight text-text-secondary"
        style={{ maxWidth: 48 }}
      >
        {t('food.logDetails.novaGroup').replace(' ', '\n')}
      </Text>

      {plated ? (
        <RetroGradeBadge size={40} borderRadius={10} backgroundColor={colors.bg} tilt={2}>
          <Text
            style={[
              { color: colors.text, fontWeight: '700', fontSize: 20, lineHeight: 24 },
              displayFont,
            ]}
          >
            {group}
          </Text>
        </RetroGradeBadge>
      ) : (
        <View
          style={{
            backgroundColor: colors.bg,
            width: 40,
            height: 40,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 20, lineHeight: 24 }}>
            {group}
          </Text>
        </View>
      )}

      <Text
        className="flex-1 text-base font-medium text-text-primary"
        style={plated ? displayFont : undefined}
        numberOfLines={2}
      >
        {description}
      </Text>
    </SkinBox>
  );
}

function LabelsRow({ activeLabels }: { activeLabels: typeof LABEL_KEYS }) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const primaryInk = useSkinInk('primary');
  const plated = isPlated(theme.skin);
  const { t } = useTranslation();

  return (
    <SkinBox
      className="flex-row items-center gap-3 rounded-card px-4 py-3"
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.background.ink5,
      }}
    >
      <Sticker
        tone="yellow"
        size={40}
        tilt={2}
        flatClassName="h-10 w-10 items-center justify-center rounded-control"
        flatStyle={{ backgroundColor: theme.colors.background.ink5 }}
        flatInk={theme.colors.text.secondary}
      >
        {(ink) => <Tag size={18} color={ink} />}
      </Sticker>

      <Text className="text-xs font-semibold text-text-secondary">
        {t('food.logDetails.foodLabels')}
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="flex-1"
        contentContainerStyle={plated ? { gap: 8, paddingBottom: 2, paddingRight: 2 } : { gap: 8 }}
      >
        {activeLabels.map(({ translationKey }) =>
          plated ? (
            <SkinBox key={translationKey} tone="primary" className="rounded-tag px-3 py-1">
              <Text
                className="text-sm font-semibold"
                style={[{ color: primaryInk ?? theme.colors.accent.primary }, displayFont]}
              >
                {t(translationKey)}
              </Text>
            </SkinBox>
          ) : (
            <View
              key={translationKey}
              className="rounded-tag px-3 py-1"
              style={{
                borderWidth: theme.borderWidth.thin,
                borderColor: theme.colors.accent.primary,
              }}
            >
              <Text
                className="text-sm font-semibold"
                style={{ color: theme.colors.accent.primary }}
              >
                {t(translationKey)}
              </Text>
            </View>
          )
        )}
      </ScrollView>
    </SkinBox>
  );
}

export function NutritionQualityData({
  nutriScore,
  ecoScore,
  novaGroup,
  labels,
}: NutritionQualityDataProps) {
  const { t } = useTranslation();

  const normalizedNutriScore = normalizeNutritionQualityScore(nutriScore);
  const normalizedEcoScore = normalizeNutritionQualityScore(ecoScore);
  const activeLabels = LABEL_KEYS.filter(({ key }) => labels?.[key] === true);
  const hasScores = normalizedNutriScore != null || normalizedEcoScore != null;
  const hasData = hasNutritionQualityData({
    nutriScore,
    ecoScore,
    novaGroup,
    labels,
  });

  if (!hasData) {
    return null;
  }

  const novaDescriptions: Record<number, string> = {
    1: t('food.logDetails.nova1'),
    2: t('food.logDetails.nova2'),
    3: t('food.logDetails.nova3'),
    4: t('food.logDetails.nova4'),
  };

  return (
    <View className="mt-3 gap-3">
      {hasScores ? (
        <View className="flex-row gap-3">
          {normalizedNutriScore ? (
            <ScoreCard
              label={t('food.logDetails.nutriScore')}
              score={normalizedNutriScore}
              tilt={-3}
            />
          ) : null}
          {normalizedEcoScore ? (
            <ScoreCard label={t('food.logDetails.ecoScore')} score={normalizedEcoScore} tilt={2} />
          ) : null}
        </View>
      ) : null}

      {novaGroup != null ? (
        <NovaRow group={novaGroup} description={novaDescriptions[novaGroup] ?? String(novaGroup)} />
      ) : null}

      {activeLabels.length > 0 ? <LabelsRow activeLabels={activeLabels} /> : null}
    </View>
  );
}
