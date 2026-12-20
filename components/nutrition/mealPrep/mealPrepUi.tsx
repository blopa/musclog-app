import type { LucideIcon } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import { SkinReadout } from '@/components/skin/SkinReadout';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { Chip } from '@/components/theme/Chip';
import { TextInput } from '@/components/theme/TextInput';
import type { MealType } from '@/database/models';
import { resolveMeals } from '@/database/services/mealResolution';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import { formatLocalCalendarDayIso, parseLocalCalendarDate } from '@/utils/calendarDate';
import { isPlated } from '@/utils/skin';

export type PrepState = Awaited<ReturnType<typeof mealPrep.list>>;
export type PrepBatch = PrepState['batches'][number];
export type PrepCook = PrepState['cookPlans'][number];
export type PrepReservation = PrepState['reservations'][number];
export type PrepShoppingItem = Awaited<ReturnType<typeof mealPrep.shoppingList>>[number];

export const TODAY = () => formatLocalCalendarDayIso(new Date());
export const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack', 'other'];
export const EMPTY_PREP: PrepState = { batches: [], cookPlans: [], reservations: [], budgets: [] };

export function usePrepText() {
  const { t, i18n } = useTranslation();
  const locale = i18n?.resolvedLanguage ?? i18n?.language ?? 'en-US';
  function tr(key: string, defaultValue: string, options?: Record<string, string | number>) {
    return t('meals.prep.' + key, { defaultValue, ...options });
  }
  function dateLabel(iso: string) {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(parseLocalCalendarDate(iso));
  }
  function num(value: number) {
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  }
  return { tr, t, locale, num, dateLabel };
}

export function useMealPrepState(enabled = true) {
  const [state, setState] = useState<PrepState>(EMPTY_PREP);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const request = useRef(0);
  const reload = useCallback(async () => {
    if (!enabled) return;
    const seq = ++request.current;
    try {
      const current = await mealPrep.list();
      if (request.current === seq) {
        setState(current);
        setFailed(false);
      }
    } catch {
      if (request.current === seq) setFailed(true);
    } finally {
      if (request.current === seq) setLoading(false);
    }
  }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    const loadFromLedger = () => {
      if (!disposed) void reload();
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

export function positiveNumber(value: string) {
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value.trim())) return undefined;
  const number = Number(value.trim().replace(',', '.'));
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

export function PrepCaption({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
      {children}
    </Text>
  );
}

export function PrepTitle({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Text className="text-base font-semibold" style={{ color: theme.colors.text.primary }}>
      {children}
    </Text>
  );
}

export function PrepCard({
  title,
  detail,
  icon: Icon,
  children,
  testID,
  plated = false,
}: {
  title: string;
  detail?: string;
  icon?: LucideIcon;
  children?: ReactNode;
  testID?: string;
  plated?: boolean;
}) {
  const theme = useTheme();
  if (plated && isPlated(theme.skin)) {
    return (
      <PlatedPrepCard title={title} detail={detail} icon={Icon} testID={testID}>
        {children}
      </PlatedPrepCard>
    );
  }

  return (
    <SkinReadout
      testID={testID}
      accent={theme.colors.accent.primary}
      background={theme.colors.background.card}
      padding={{ paddingHorizontal: 14, paddingVertical: 13 }}
      className="gap-2"
    >
      <View className="flex-row items-start gap-3">
        {Icon ? <Icon size={theme.iconSize.md} color={theme.colors.accent.primary} /> : null}
        <View className="flex-1 gap-1">
          <PrepTitle>{title}</PrepTitle>
          {detail ? <PrepCaption>{detail}</PrepCaption> : null}
        </View>
      </View>
      {children}
    </SkinReadout>
  );
}

function PlatedPrepCard({
  title,
  detail,
  icon: Icon,
  children,
  testID,
}: {
  title: string;
  detail?: string;
  icon?: LucideIcon;
  children?: ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const displayFont = useDisplayFont();

  return (
    <SkinSurface tone="dark" plate="none" radius={theme.borderRadius.card} testID={testID}>
      <View className="gap-3 px-4 py-4">
        <View className="flex-row items-center gap-3">
          {Icon ? (
            <Sticker size={32} tone="primary">
              {(ink) => <Icon size={theme.iconSize.md} color={ink} />}
            </Sticker>
          ) : null}
          <View className="min-w-0 flex-1 gap-1">
            <Text
              accessibilityRole="header"
              className="text-base font-semibold"
              style={[{ color: theme.colors.text.primary }, displayFont]}
            >
              {title}
            </Text>
            {detail ? <PrepCaption>{detail}</PrepCaption> : null}
          </View>
        </View>
        <View className="gap-2 border-t pt-3" style={{ borderColor: theme.colors.border.light }}>
          {children}
        </View>
      </View>
    </SkinSurface>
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
  );
}

export function OptionalNote({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { tr } = usePrepText();
  return (
    <TextInput
      label={tr('note', 'Note (optional)')}
      value={value}
      onChangeText={onChange}
      maxLength={500}
    />
  );
}

export function useIngredientsPreview(recipeId: string | undefined) {
  const [preview, setPreview] = useState<{
    recipeId: string;
    lines: { name: string; grams: number }[];
  }>();
  useEffect(() => {
    if (!recipeId) return;
    let active = true;
    void resolveMeals([recipeId]).then(
      (meals) => {
        if (!active) return;
        const meal = meals.get(recipeId);
        setPreview({
          recipeId,
          lines: meal?.textLines.map(({ name, grams }) => ({ name, grams })) ?? [],
        });
      },
      () => {
        if (active) setPreview({ recipeId, lines: [] });
      }
    );
    return () => {
      active = false;
    };
  }, [recipeId]);
  return preview?.recipeId === recipeId ? (preview?.lines ?? []) : [];
}
