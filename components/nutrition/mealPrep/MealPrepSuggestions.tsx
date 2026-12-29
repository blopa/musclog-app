import { ArrowRightLeft, Box, Lock, LockOpen, Utensils, WandSparkles } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ListRow } from 'platework/src/components/ListRow';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { TextButton } from 'platework/src/components/TextButton';
import { TextInput } from 'platework/src/components/TextInput';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import type { MealType } from '@/database/models';
import type Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { mealPrep } from '@/services/mealPrep';
import {
  generateMealPrepDraft,
  type MealPrepDraft,
  resolveMealPrepDraftIngredient,
  saveMealPrepDraft,
} from '@/services/mealPrepDraft';
import { getMealPrepSuggestions, type MealPrepSuggestion } from '@/services/mealPrepSuggestions';

import { QuantityStepper } from './MealPrepFields';
import {
  PrepDate,
  PrepItemCard,
  PrepMealTypes,
  PrepNote,
  type PrepReservation,
  usePrepFormat,
} from './mealPrepUi';

type Props = {
  onClose: () => void;
  onSaved: (date: string) => void;
  initialDate: string;
  initialMealType?: MealType;
  reservations: readonly PrepReservation[];
};

type Review =
  | { kind: 'local'; candidate: MealPrepSuggestion }
  | { kind: 'draft'; draft: MealPrepDraft; generated: MealPrepDraft };

type Status = { matches: MealPrepSuggestion[] } | { error: true };
type Filters = { preferredIngredients: string[]; excludedIngredients: string[] };

const words = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);

function Summary({
  nutrients,
  servings,
}: {
  nutrients: MealPrepSuggestion['nutrients'];
  servings: number;
}) {
  const { t, num } = usePrepFormat();
  const intake = useIntakeMask();
  const { formatEnergyWithUnit } = useEnergyUnit();

  if (intake.isHidden) {
    return null;
  }

  return (
    <PrepNote>
      {t('meals.prep.suggestionNutrition', {
        energy: formatEnergyWithUnit(nutrients.calories * servings),
        p: num(nutrients.protein * servings),
        c: num(nutrients.carbs * servings),
        f: num(nutrients.fat * servings),
        fiber: num(nutrients.fiber * servings),
      })}
    </PrepNote>
  );
}

function Why({ reasons }: { reasons: MealPrepSuggestion['reasons'] }) {
  const { t } = usePrepFormat();
  const intake = useIntakeMask();
  const labels = {
    prepared: t('meals.prep.suggestionReasonPrepared'),
    'budget-fit': t('meals.prep.suggestionReasonBudget'),
    'preferred-ingredient': t('meals.prep.suggestionReasonPreferred'),
    favorite: t('meals.prep.suggestionReasonFavorite'),
    recent: t('meals.prep.suggestionReasonRecent'),
    saved: t('meals.prep.suggestionReasonSaved'),
  };
  return (
    <>
      {reasons
        .filter((reason) => !intake.isHidden || reason !== 'budget-fit')
        .map((reason) => (
          <PrepNote key={reason}>{labels[reason]}</PrepNote>
        ))}
    </>
  );
}

function MatchDraftIngredient({
  name,
  onMatch,
  onClose,
}: {
  name: string;
  onMatch: (foodId: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = usePrepFormat();
  const theme = useTheme();
  const [query, setQuery] = useState(name);
  const [found, setFound] = useState<Food[]>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [failed, setFailed] = useState(false);

  const run = async (work: () => Promise<void>) => {
    if (lock.current) {
      return;
    }

    lock.current = true;
    setBusy(true);
    setFailed(false);
    try {
      await work();
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <View className="gap-2">
      <TextInput
        label={t('meals.prep.suggestionMatchSearch')}
        value={query}
        onChangeText={setQuery}
        editable={!busy}
        maxLength={120}
      />
      <TextButton
        label={t('meals.prep.suggestionMatchFind')}
        disabled={busy || query.trim().length < 2}
        onPress={() =>
          void run(async () => setFound(await FoodService.searchFoods(query.trim(), { limit: 6 })))
        }
      />
      {found?.length === 0 ? <PrepNote>{t('meals.prep.suggestionMatchEmpty')}</PrepNote> : null}
      {found?.map((food) => (
        <ListRow
          key={food.id}
          variant="card"
          title={food.name}
          icon={Utensils}
          disabled={busy}
          onPress={() => void run(() => onMatch(food.id))}
        />
      ))}
      {failed ? (
        <Text accessibilityRole="alert" style={{ color: theme.colors.status.error }}>
          {t('meals.prep.suggestionMatchError')}
        </Text>
      ) : null}
      <TextButton label={t('meals.prep.suggestionMatchClose')} onPress={onClose} disabled={busy} />
    </View>
  );
}

function DraftIngredients({
  draft,
  servings,
  disabled,
  matching,
  onMatch,
  onChange,
}: {
  draft: MealPrepDraft;
  servings: number;
  disabled: boolean;
  matching: number | undefined;
  onMatch: (index: number | undefined) => void;
  onChange: (draft: MealPrepDraft) => void;
}) {
  const { t, num } = usePrepFormat();
  const labels = {
    matched: t('meals.prep.suggestionIngredientMatched'),
    estimated: t('meals.prep.suggestionIngredientEstimated'),
    unresolved: t('meals.prep.suggestionIngredientUnresolved'),
  };
  return (
    <View className="gap-2">
      <SectionLabel>{t('meals.prep.suggestionIngredients')}</SectionLabel>
      {draft.ingredients.map((ingredient, index) => (
        <PrepItemCard
          key={String(index)}
          icon={Utensils}
          title={t('meals.prep.suggestionIngredientAmount', {
            name: ingredient.name,
            grams: num((ingredient.grams * servings) / draft.servings),
          })}
          subtitle={labels[ingredient.status]}
        >
          {ingredient.providerName ? <PrepNote>{ingredient.providerName}</PrepNote> : null}
          {matching === index ? (
            <MatchDraftIngredient
              name={ingredient.name}
              onMatch={async (foodId) => {
                const updated = await resolveMealPrepDraftIngredient(draft, index, foodId);
                onChange(updated);
                onMatch(undefined);
              }}
              onClose={() => onMatch(undefined)}
            />
          ) : ingredient.status !== 'matched' ? (
            <TextButton
              label={t('meals.prep.suggestionMatchIngredient')}
              disabled={disabled || matching !== undefined}
              onPress={() => onMatch(index)}
            />
          ) : null}
        </PrepItemCard>
      ))}
    </View>
  );
}

function SlotSuggestions({
  date,
  mealType,
  occupied,
  filters,
  onSaved,
  onClose,
  selection,
}: {
  date: string;
  mealType: MealType;
  occupied: boolean;
  filters: Filters;
  onSaved: Props['onSaved'];
  onClose: Props['onClose'];
  selection: ReactNode;
}) {
  const { t, dateLabel, num } = usePrepFormat();
  const theme = useTheme();
  const { isAiConfigured } = useSettings();
  const [results, setResults] = useState<Status>();
  const [retry, setRetry] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [pinned, setPinned] = useState(false);
  const [review, setReview] = useState<Review>();
  const [matching, setMatching] = useState<number>();
  const [portion, setPortion] = useState(1);
  const [writing, setWriting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<'draft' | 'save' | 'occupied'>();
  const [noLongerOpen, setNoLongerOpen] = useState(false);
  const saveLock = useRef(false);
  const request = useRef<AbortController | null>(null);
  const unavailable = occupied || noLongerOpen;
  const draftEdited =
    review?.kind === 'draft' && (review.draft !== review.generated || portion !== 1);
  const discardGuard = useDiscardGuard({
    visible: true,
    isDirty: draftEdited,
    onDiscard: () => resetReview(),
  });

  useEffect(() => {
    if (unavailable) {
      return;
    }

    let current = true;
    void getMealPrepSuggestions({ date, mealType, ...filters }).then(
      (matches) => {
        if (current) {
          setResults({ matches });
        }
      },
      () => {
        if (current) {
          setResults({ error: true });
        }
      }
    );
    return () => {
      current = false;
    };
  }, [date, mealType, filters, retry, unavailable]);

  useEffect(() => () => request.current?.abort(), []);

  const matches = results && 'matches' in results ? results.matches : [];
  const candidate = matches[cursor];
  const size = portion;
  const max = review?.kind === 'local' ? (review.candidate.availableServings ?? 100) : 20;
  const min = review?.kind === 'draft' ? 0.05 : 0.01;
  const canSave =
    !unavailable &&
    !writing &&
    matching === undefined &&
    size > 0 &&
    size >= min &&
    size <= max &&
    (review?.kind !== 'draft' ||
      review.draft.ingredients.every((item) => item.status !== 'unresolved'));

  const generate = async () => {
    if (unavailable || request.current || !isAiConfigured) {
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setGenerating(true);
    setError(undefined);
    try {
      const draft = await generateMealPrepDraft({
        date,
        mealType,
        ...filters,
        signal: controller.signal,
      });
      if (controller.signal.aborted) {
        return;
      }

      setPortion(1);
      setReview({ kind: 'draft', draft, generated: draft });
    } catch {
      if (!controller.signal.aborted) {
        setError('draft');
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        if (!controller.signal.aborted) {
          setGenerating(false);
        }
      }
    }
  };

  const discardGeneration = () => {
    request.current?.abort();
    request.current = null;
    setGenerating(false);
  };

  const save = async () => {
    if (!review || size <= 0 || !canSave || saveLock.current) {
      return;
    }

    saveLock.current = true;
    setWriting(true);
    setError(undefined);
    try {
      if (review.kind === 'draft') {
        await saveMealPrepDraft(review.draft, size);
      } else {
        const { batchId, recipeId } = review.candidate;
        await mealPrep.saveSuggestedReservation({
          date,
          mealType,
          servings: size,
          ...(batchId ? { batchId } : { recipeId }),
        });
      }
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'MealPrepSlotOccupiedError') {
        setNoLongerOpen(true);
        setError('occupied');
      } else {
        setError('save');
      }

      return;
    } finally {
      saveLock.current = false;
      setWriting(false);
    }

    onSaved(date);
  };

  const resetReview = () => {
    setMatching(undefined);
    setError(undefined);
    setReview(undefined);
  };

  const mealLabel = getMealTypeOptions(theme, t).find((type) => type.id === mealType)?.label;

  return (
    <FullScreenModal
      visible
      title={review ? t('meals.prep.suggestionReview') : t('meals.prep.suggestMeal')}
      onClose={review ? discardGuard.requestClose : onClose}
      closable={!writing}
      footer={
        review ? (
          <View className="px-4 pb-5">
            <Button
              label={t('meals.prep.suggestionSave')}
              width="full"
              variant="gradientCta"
              loading={writing}
              disabled={!canSave}
              onPress={() => void save()}
            />
          </View>
        ) : undefined
      }
    >
      <View className="gap-4 px-4 pb-6 pt-5">
        {review ? (
          <>
            <TextButton
              label={t('meals.prep.suggestionBack')}
              disabled={writing}
              onPress={resetReview}
            />
            <PrepItemCard
              title={review.kind === 'draft' ? review.draft.name : review.candidate.name}
              subtitle={mealLabel ? `${dateLabel(date)} · ${mealLabel}` : dateLabel(date)}
              icon={review.kind === 'draft' ? WandSparkles : Utensils}
            >
              {review.kind === 'local' ? <Why reasons={review.candidate.reasons} /> : null}
              {review.kind === 'draft' && review.draft.instructions ? (
                <PrepNote>{review.draft.instructions}</PrepNote>
              ) : null}
              <PrepNote>{t('meals.prep.suggestionSaveNotice')}</PrepNote>
            </PrepItemCard>
            <QuantityStepper
              label={t('meals.prep.suggestionServings')}
              value={size}
              onChange={setPortion}
              step={0.5}
              min={min}
              max={max}
            />
            {size > max ? (
              <PrepNote>{t('meals.prep.suggestionPortionLimit', { amount: num(max) })}</PrepNote>
            ) : null}
            {review.kind === 'local' && size > 0 ? (
              <Summary
                nutrients={review.candidate.nutrients}
                servings={size / review.candidate.servings}
              />
            ) : null}
            {review.kind === 'draft' ? (
              <>
                {review.draft.nutrients && size > 0 ? (
                  <Summary nutrients={review.draft.nutrients} servings={size} />
                ) : null}
                <DraftIngredients
                  draft={review.draft}
                  servings={size}
                  disabled={writing}
                  matching={matching}
                  onMatch={setMatching}
                  onChange={(draft) =>
                    setReview((current) =>
                      current?.kind === 'draft' && current.draft === review.draft
                        ? { kind: 'draft', draft, generated: current.generated }
                        : current
                    )
                  }
                />
                {review.draft.ingredients.some((item) => item.status === 'unresolved') ? (
                  <PrepNote>{t('meals.prep.suggestionUnresolvedHelp')}</PrepNote>
                ) : null}
              </>
            ) : null}
          </>
        ) : (
          <>
            {selection}
            {unavailable ? (
              <PrepItemCard icon={Utensils} title={t('meals.prep.suggestionOccupied')} />
            ) : (
              <>
                {results === undefined ? (
                  <ActivityIndicator color={theme.colors.accent.primary} />
                ) : null}
                {results && 'error' in results ? (
                  <PrepItemCard icon={Utensils} title={t('meals.prep.suggestionLoadError')}>
                    <TextButton
                      label={t('meals.prep.retry')}
                      onPress={() => {
                        setResults(undefined);
                        setRetry((value) => value + 1);
                      }}
                    />
                  </PrepItemCard>
                ) : null}
                {results && 'matches' in results && matches.length === 0 ? (
                  <PrepItemCard icon={Utensils} title={t('meals.prep.suggestionEmpty')}>
                    <PrepNote>{t('meals.prep.suggestionEmptyHelp')}</PrepNote>
                  </PrepItemCard>
                ) : null}
                {candidate ? (
                  <PrepItemCard
                    title={candidate.name}
                    icon={candidate.kind === 'batch' ? Box : Utensils}
                  >
                    <Why reasons={candidate.reasons} />
                    <Summary nutrients={candidate.nutrients} servings={1} />
                    <View className="flex-row flex-wrap gap-3">
                      <Button
                        label={t('meals.prep.suggestionSwap')}
                        icon={ArrowRightLeft}
                        variant="outline"
                        size="sm"
                        disabled={pinned || matches.length < 2}
                        onPress={() => setCursor((index) => (index + 1) % matches.length)}
                      />
                      <Button
                        label={
                          pinned ? t('meals.prep.suggestionUnpin') : t('meals.prep.suggestionPin')
                        }
                        icon={pinned ? LockOpen : Lock}
                        variant="outline"
                        size="sm"
                        onPress={() => setPinned((value) => !value)}
                      />
                    </View>
                    {pinned ? <PrepNote>{t('meals.prep.suggestionPinned')}</PrepNote> : null}
                    <Button
                      label={t('meals.prep.suggestionReview')}
                      width="full"
                      disabled={generating}
                      onPress={() => {
                        setError(undefined);
                        setPortion(candidate.servings);
                        setReview({ kind: 'local', candidate });
                      }}
                    />
                  </PrepItemCard>
                ) : null}
                {isAiConfigured ? (
                  <PrepItemCard icon={WandSparkles} title={t('meals.prep.suggestionAi')}>
                    <PrepNote>{t('meals.prep.suggestionAiNotice')}</PrepNote>
                    {generating ? (
                      <View className="flex-row flex-wrap items-center gap-2">
                        <ActivityIndicator color={theme.colors.accent.primary} />
                        <TextButton
                          label={t('meals.prep.suggestionCancelDraft')}
                          onPress={discardGeneration}
                        />
                      </View>
                    ) : (
                      <TextButton
                        label={t('meals.prep.suggestionAi')}
                        onPress={() => void generate()}
                      />
                    )}
                  </PrepItemCard>
                ) : (
                  <PrepNote>{t('meals.prep.suggestionAiUnavailable')}</PrepNote>
                )}
              </>
            )}
          </>
        )}
        {review && occupied ? <PrepNote>{t('meals.prep.suggestionOccupied')}</PrepNote> : null}
        {error ? (
          <Text accessibilityRole="alert" style={{ color: theme.colors.status.error }}>
            {error === 'draft'
              ? t('meals.prep.suggestionDraftError')
              : error === 'occupied'
                ? t('meals.prep.suggestionOccupied')
                : t('meals.prep.suggestionSaveError')}
          </Text>
        ) : null}
      </View>
      <DiscardChangesModal {...discardGuard.confirmationProps} />
    </FullScreenModal>
  );
}

export function MealPrepSuggestions({
  onClose,
  onSaved,
  initialDate,
  initialMealType,
  reservations,
}: Props) {
  const { t } = usePrepFormat();
  const [date, setDate] = useState(initialDate);
  const [mealType, setMealType] = useState<MealType>(initialMealType ?? 'lunch');
  const [showFilters, setShowFilters] = useState(false);
  const [likes, setLikes] = useState('');
  const [avoids, setAvoids] = useState('');
  const [filters, setFilters] = useState<Filters>({
    preferredIngredients: [],
    excludedIngredients: [],
  });
  const occupied = reservations.some(
    (item) =>
      item.date === date &&
      item.mealType === mealType &&
      (item.status === 'planned' || item.status === 'logged')
  );

  return (
    <SlotSuggestions
      key={JSON.stringify([date, mealType, filters])}
      date={date}
      mealType={mealType}
      occupied={occupied}
      filters={filters}
      onClose={onClose}
      onSaved={onSaved}
      selection={
        <View className="gap-3">
          <PrepDate label={t('meals.prep.suggestionDate')} date={date} onChange={setDate} />
          <PrepMealTypes value={mealType} onChange={setMealType} />
          <TextButton
            label={t('meals.prep.suggestionFilters')}
            accessibilityState={{ expanded: showFilters }}
            onPress={() => setShowFilters((value) => !value)}
          />
          {showFilters ? (
            <View className="gap-3">
              <TextInput
                label={t('meals.prep.suggestionLikes')}
                value={likes}
                maxLength={240}
                onChangeText={setLikes}
              />
              <TextInput
                label={t('meals.prep.suggestionAvoids')}
                value={avoids}
                maxLength={240}
                onChangeText={setAvoids}
              />
              <PrepNote>{t('meals.prep.suggestionFiltersHelp')}</PrepNote>
              <TextButton
                label={t('meals.prep.suggestionApplyFilters')}
                onPress={() => {
                  setFilters({
                    preferredIngredients: words(likes),
                    excludedIngredients: words(avoids),
                  });
                  setShowFilters(false);
                }}
              />
            </View>
          ) : null}
        </View>
      }
    />
  );
}
