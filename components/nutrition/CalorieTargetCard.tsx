import { type LucideIcon, Minus, Plus } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { PlatedKey } from 'platework/src/skin/PlatedKey';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated, type ToneName } from 'platework/src/theme/skin';
import type { ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  Text,
  TextInput,
  type TextInputInstance,
  type TextStyle,
  View,
} from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export type CalorieBalance = 'deficit' | 'surplus' | 'maintenance';

type CalorieEstimate = {
  hint: string;
  balance: CalorieBalance;
  balanceLabel: string;
  tissueHint: string | null;
  note?: ReactNode;
};

type CalorieValueProps = {
  value: string;
  isEditing: boolean;
  inputRef: Ref<TextInputInstance>;
  inputValue: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  onSubmitEditing: () => void;
  onPressValue: () => void;
};

type CalorieTargetCardProps = CalorieValueProps & {
  unit: string;
  onDecrease: () => void;
  onIncrease: () => void;
  estimate: CalorieEstimate | null;
};

const PLATED_KEY_SIZE = 40;

const BALANCE_TONES: Record<CalorieBalance, ToneName> = {
  deficit: 'pink',
  surplus: 'cyan',
  maintenance: 'paper',
};

function CalorieValue({
  value,
  isEditing,
  inputRef,
  inputValue,
  onChangeText,
  onBlur,
  onSubmitEditing,
  onPressValue,
  className,
  style,
}: CalorieValueProps & { className: string; style: TextStyle }) {
  if (isEditing) {
    return (
      <TextInput
        ref={inputRef}
        value={inputValue}
        onChangeText={onChangeText}
        onBlur={onBlur}
        onSubmitEditing={onSubmitEditing}
        keyboardType="numeric"
        className={`p-0 text-center ${className}`}
        style={[{ minWidth: 80 }, style]}
        returnKeyType="done"
        selectTextOnFocus
      />
    );
  }

  return (
    <Pressable accessibilityRole="button" onPress={onPressValue}>
      <Text className={className} style={style}>
        {value}
      </Text>
    </Pressable>
  );
}

function FlatCalorieTargetCard({
  unit,
  onDecrease,
  onIncrease,
  estimate,
  ...valueProps
}: CalorieTargetCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View
      className="relative mb-6 overflow-hidden rounded-card border p-6"
      style={{
        borderColor: theme.colors.border.brand,
        backgroundColor: theme.colors.background.cardElevated,
      }}
    >
      <View className="relative z-10 items-center">
        <Text className="mb-1 text-xs font-medium text-text-secondary">
          {t('nutritionGoals.totalDailyCalories')}
        </Text>
        <View className="w-full flex-row items-center justify-center gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.a11y.decrease')}
            onPress={onDecrease}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
            style={{ backgroundColor: theme.colors.background.ink10 }}
            hitSlop={12}
          >
            <Minus size={theme.iconSize.lg} color={theme.colors.text.primary} />
          </Pressable>

          <View className="min-w-0 shrink flex-row flex-wrap items-baseline justify-center gap-x-2">
            <CalorieValue
              {...valueProps}
              className="text-4xl font-bold tabular-nums text-text-primary"
              style={{ color: theme.colors.text.primary }}
            />
            <Text className="text-lg font-semibold text-accent-primary">{unit}</Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.a11y.increase')}
            onPress={onIncrease}
            className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
            style={{ backgroundColor: theme.colors.background.ink10 }}
            hitSlop={12}
          >
            <Plus size={theme.iconSize.lg} color={theme.colors.text.primary} />
          </Pressable>
        </View>

        {estimate ? (
          <View className="mt-3 items-center gap-1">
            <Text className="text-xs text-text-secondary">{estimate.hint}</Text>
            {estimate.note}
            {estimate.balance === 'maintenance' ? (
              <Text className="text-xs font-semibold text-accent-primary">
                {estimate.balanceLabel}
              </Text>
            ) : (
              <Text
                className="text-xs font-semibold"
                style={{
                  color:
                    estimate.balance === 'deficit'
                      ? theme.colors.status.error
                      : theme.colors.status.brandBright,
                }}
              >
                {estimate.balanceLabel}
              </Text>
            )}
            {estimate.tissueHint ? (
              <Text className="text-center text-[11px] text-text-secondary">
                {estimate.tissueHint}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function PlatedStepKey({
  icon: Icon,
  accessibilityLabel,
  onPress,
}: {
  icon: LucideIcon;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <PlatedKey
      face={PLATED_KEY_SIZE}
      tone="paper"
      radius={theme.borderRadius.inner}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={12}
    >
      {(ink) => <Icon size={theme.iconSize.lg} color={ink} strokeWidth={3} />}
    </PlatedKey>
  );
}

function PlatedCalorieTargetCard({
  unit,
  onDecrease,
  onIncrease,
  estimate,
  ...valueProps
}: CalorieTargetCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const { tones } = usePlatedSkin();
  const { ink, inkSoft } = tones.primary;

  return (
    <SkinSurface
      tone="primary"
      plate="lg"
      plateTone="pink"
      outline="strong"
      outlineColor={tones.dark.outline}
      tier="slab"
      seed="calorie-target"
      radius={theme.borderRadius.card}
      className="mb-6"
      faceClassName="items-center px-4 py-6"
      testID="calorie-target-card"
      decor={[
        { shape: 'sparks', tone: 'pink', anchor: 'topRight', x: 12, y: 8, size: 22 },
        { shape: 'squiggle', tone: 'cyan', anchor: 'bottomLeft', x: 14, y: 10, size: 34 },
      ]}
    >
      <Text className="mb-2 text-sm font-semibold" style={{ color: ink }}>
        {t('nutritionGoals.totalDailyCalories')}
      </Text>
      <View className="w-full flex-row items-center justify-center gap-3">
        <PlatedStepKey
          icon={Minus}
          accessibilityLabel={t('common.a11y.decrease')}
          onPress={onDecrease}
        />
        <View className="min-w-0 shrink flex-row flex-wrap items-baseline justify-center gap-x-2">
          <CalorieValue
            {...valueProps}
            className="text-5xl font-bold tabular-nums"
            style={{ ...displayFont, color: ink, paddingRight: 4 }}
          />
          <Text className="text-lg font-bold" style={{ ...displayFont, color: ink }}>
            {unit}
          </Text>
        </View>
        <PlatedStepKey
          icon={Plus}
          accessibilityLabel={t('common.a11y.increase')}
          onPress={onIncrease}
        />
      </View>

      {estimate ? (
        <View className="mt-3 items-center gap-2">
          <Text className="text-xs font-semibold" style={{ color: inkSoft }}>
            {estimate.hint}
          </Text>
          {estimate.note}
          <SkinSurface
            tone={BALANCE_TONES[estimate.balance]}
            plate="sm"
            outline="regular"
            tier="rect"
            radius={theme.borderRadius.tag}
            style={{ transform: [{ rotate: '-2deg' }] }}
            faceClassName="px-3 py-1"
          >
            <Text
              className="text-center text-sm font-semibold"
              style={{ color: tones[BALANCE_TONES[estimate.balance]].ink }}
            >
              {estimate.balanceLabel}
            </Text>
          </SkinSurface>
          {estimate.tissueHint ? (
            <Text className="text-center text-[11px]" style={{ color: inkSoft }}>
              {estimate.tissueHint}
            </Text>
          ) : null}
        </View>
      ) : null}
    </SkinSurface>
  );
}

export function CalorieTargetCard(props: CalorieTargetCardProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? (
    <PlatedCalorieTargetCard {...props} />
  ) : (
    <FlatCalorieTargetCard {...props} />
  );
}
