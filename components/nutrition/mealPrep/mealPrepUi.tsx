import { CalendarDays, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import { Chip } from '@/components/theme/Chip';
import { HeaderMenuButton } from '@/components/theme/HeaderMenuButton';
import { IconBadge } from '@/components/theme/IconBadge';
import { IconButton } from '@/components/theme/IconButton';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextButton } from '@/components/theme/TextButton';
import type { MealType } from '@/database/models';
import { resolveMeals } from '@/database/services/mealResolution';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import {
  formatLocalCalendarDayIso,
  localCalendarDayPlusDays,
  parseLocalCalendarDate,
} from '@/utils/calendarDate';
import { isPlated, type ToneName } from '@/utils/skin';

export type PrepState = Awaited<ReturnType<typeof mealPrep.list>>;
export type PrepBatch = PrepState['batches'][number];
export type PrepCook = PrepState['cookPlans'][number];
export type PrepReservation = PrepState['reservations'][number];
export type PrepShoppingItem = Awaited<ReturnType<typeof mealPrep.shoppingList>>[number];

export const TODAY = () => formatLocalCalendarDayIso(new Date());
export const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack', 'other'];
export const EMPTY_PREP: PrepState = { batches: [], cookPlans: [], reservations: [], budgets: [] };

export function shiftDay(iso: string, days: number) {
  return formatLocalCalendarDayIso(localCalendarDayPlusDays(parseLocalCalendarDate(iso), days));
}

export function usePrepFormat() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const locale = i18n?.resolvedLanguage ?? i18n?.language ?? 'en-US';
  const num = useCallback(
    (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value),
    [locale]
  );
  const dateLabel = useCallback(
    (iso: string) =>
      new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric' }).format(
        parseLocalCalendarDate(iso)
      ),
    [locale]
  );
  const dayLabel = useCallback(
    (iso: string) => {
      const today = TODAY();
      if (iso === today) {
        return t('meals.prep.today');
      }

      if (iso === shiftDay(today, 1)) {
        return t('meals.prep.tomorrow');
      }

      if (iso === shiftDay(today, -1)) {
        return t('meals.prep.yesterday');
      }

      return dateLabel(iso);
    },
    [t, dateLabel]
  );
  const servings = useCallback(
    (value: number) => t('meals.prep.servingsCount', { count: value, amount: num(value) }),
    [t, num]
  );
  const mealOptions = getMealTypeOptions(theme, t);
  const mealOption = (type: MealType) =>
    mealOptions.find((option) => option.id === type) ?? mealOptions[0];
  return { t, locale, num, dateLabel, dayLabel, servings, mealOption };
}

export function useMealPrepState(enabled = true) {
  const [state, setState] = useState<PrepState>(EMPTY_PREP);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const request = useRef(0);
  const reload = useCallback(async () => {
    if (!enabled) {
      return;
    }

    const seq = ++request.current;
    try {
      const current = await mealPrep.list();
      if (request.current === seq) {
        setState(current);
        setFailed(false);
      }
    } catch {
      if (request.current === seq) {
        setFailed(true);
      }
    } finally {
      if (request.current === seq) {
        setLoading(false);
      }
    }
  }, [enabled]);
  useEffect(() => {
    if (!enabled) {
      return;
    }

    let disposed = false;
    const loadFromLedger = () => {
      if (!disposed) {
        void reload();
      }
    };

    void Promise.resolve().then(loadFromLedger);
    const unsub = mealPrep.subscribe(loadFromLedger);
    return () => {
      disposed = true;
      request.current++;
      unsub();
    };
  }, [enabled, reload]);
  return { state, loading, failed, reload };
}

export function PrepNote({
  children,
  tone = 'muted',
}: {
  children: ReactNode;
  tone?: 'muted' | 'warning' | 'error';
}) {
  const theme = useTheme();
  const color = {
    muted: theme.colors.text.secondary,
    warning: theme.colors.status.warning,
    error: theme.colors.status.error,
  }[tone];
  return (
    <Text
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      className="text-sm"
      style={{ color }}
    >
      {children}
    </Text>
  );
}

export function PrepSection({
  title,
  action,
  children,
  testID,
}: {
  title: string;
  action?: { label: string; icon?: LucideIcon; onPress: () => void };
  children: ReactNode;
  testID?: string;
}) {
  return (
    <View className="gap-3" testID={testID}>
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <SectionLabel>{title}</SectionLabel>
        {action ? (
          <TextButton label={action.label} icon={action.icon} onPress={action.onPress} />
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function PrepEmpty({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
}) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  return (
    <GenericCard variant="flat">
      <View className="items-center gap-3 px-6 py-8">
        <IconBadge
          icon={Icon}
          tone="primary"
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.accent.primary10}
          size={theme.size['12']}
          radius={theme.borderRadius.control}
        />
        <Text
          className="text-center text-base font-semibold text-text-primary"
          style={plated ? displayFont : undefined}
        >
          {title}
        </Text>
        {description ? (
          <Text className="text-center text-sm text-text-secondary">{description}</Text>
        ) : null}
      </View>
    </GenericCard>
  );
}

type PrepItemCardProps = {
  icon: LucideIcon;
  iconColor?: string;
  iconBackground?: string;
  tone?: ToneName;
  title: string;
  subtitle?: string;
  menuLabel?: string;
  onMenuPress?: () => void;
  children?: ReactNode;
  testID?: string;
};

export function PrepItemCard({
  icon,
  iconColor,
  iconBackground,
  tone = 'primary',
  title,
  subtitle,
  menuLabel,
  onMenuPress,
  children,
  testID,
}: PrepItemCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);
  return (
    <GenericCard variant="flat">
      <View className="gap-3 p-4" testID={testID}>
        <View className="flex-row items-center gap-3">
          <IconBadge
            icon={icon}
            tone={tone}
            size={theme.size['10']}
            color={iconColor ?? theme.colors.accent.primary}
            backgroundColor={iconBackground ?? theme.colors.accent.primary10}
            radius={theme.borderRadius.control}
          />
          <View className="min-w-0 flex-1">
            <Text
              className="text-base font-semibold text-text-primary"
              style={plated ? displayFont : undefined}
              numberOfLines={2}
            >
              {title}
            </Text>
            {subtitle ? <Text className="text-sm text-text-secondary">{subtitle}</Text> : null}
          </View>
          {onMenuPress ? (
            <HeaderMenuButton
              size="sm"
              accessibilityLabel={menuLabel}
              onPress={onMenuPress}
              testID={testID ? `${testID}-menu` : undefined}
            />
          ) : null}
        </View>
        {children}
      </View>
    </GenericCard>
  );
}

export function WeekNavigator({
  start,
  onChange,
}: {
  start: string;
  onChange: (start: string) => void;
}) {
  const { t, dateLabel } = usePrepFormat();
  const theme = useTheme();
  const [picking, setPicking] = useState(false);
  const end = shiftDay(start, 6);
  const today = TODAY();
  const showsToday = today >= start && today <= end;
  const range = t('meals.prep.weekRange', { start: dateLabel(start), end: dateLabel(end) });
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-2">
        <IconButton
          icon={ChevronLeft}
          variant="header"
          accessibilityLabel={t('meals.prep.previousWeek')}
          onPress={() => onChange(shiftDay(start, -7))}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('meals.prep.pickWeek', { range })}
          onPress={() => setPicking(true)}
          className="min-w-0 flex-1 flex-row items-center justify-center gap-2 py-2"
        >
          <CalendarDays size={theme.iconSize.sm} color={theme.colors.text.secondary} />
          <Text className="text-center text-base font-semibold tabular-nums text-text-primary">
            {range}
          </Text>
        </Pressable>
        <IconButton
          icon={ChevronRight}
          variant="header"
          accessibilityLabel={t('meals.prep.nextWeek')}
          onPress={() => onChange(shiftDay(start, 7))}
        />
      </View>
      {showsToday ? null : (
        <View className="items-center">
          <TextButton label={t('meals.prep.backToToday')} onPress={() => onChange(today)} />
        </View>
      )}
      {picking ? (
        <DatePickerModal
          visible
          selectedDate={parseLocalCalendarDate(start)}
          onDateSelect={(value) => {
            onChange(formatLocalCalendarDayIso(value));
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </View>
  );
}

export function PrepDate({
  label,
  date,
  onChange,
  maxDate,
}: {
  label: string;
  date: string;
  onChange: (date: string) => void;
  maxDate?: Date;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseLocalCalendarDate(date);
  return (
    <>
      <DatePickerInput label={label} selectedDate={selected} onPress={() => setOpen(true)} />
      {open ? (
        <DatePickerModal
          visible
          selectedDate={selected}
          maxDate={maxDate}
          onDateSelect={(value) => {
            onChange(formatLocalCalendarDayIso(value));
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

export function PrepMealTypes({
  value,
  onChange,
}: {
  value: MealType;
  onChange: (value: MealType) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      <SectionLabel>{t('meals.prep.mealSlot')}</SectionLabel>
      <View className="flex-row flex-wrap gap-2">
        {getMealTypeOptions(theme, t).map(({ id, label }) => (
          <Chip
            key={id}
            role="radio"
            label={label}
            selected={id === value}
            onPress={() => onChange(id)}
          />
        ))}
      </View>
    </View>
  );
}

export type IngredientLine = { name: string; grams: number };

const NO_LINES: IngredientLine[] = [];

async function loadIngredientLines(recipeId: string): Promise<IngredientLine[]> {
  const meal = (await resolveMeals([recipeId])).get(recipeId);
  return meal?.textLines.map(({ name, grams }) => ({ name, grams })) ?? NO_LINES;
}

export function useIngredientsPreview(recipeId: string | undefined) {
  return useKeyedAsync(recipeId || null, loadIngredientLines, NO_LINES, {
    scope: 'MealPrep.ingredientsPreview',
  }).value;
}
