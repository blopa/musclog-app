import { ArrowRightLeft, Box, Lock, LockOpen, Utensils, WandSparkles } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { TextInput } from '@/components/theme/TextInput';
import type { MealType } from '@/database/models';
import type Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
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

import {
  positiveNumber,
  PrepCaption,
  PrepCard,
  PrepDate,
  PrepMealTypes,
  type PrepReservation,
  PrepTitle,
  usePrepText,
} from './mealPrepUi';

type Props = {
  onClose: () => void;
  onSaved: (date: string) => void;
  initialDate: string;
  initialMealType?: MealType;
  reservations: readonly PrepReservation[];
};

type Review =
  { kind: 'local'; candidate: MealPrepSuggestion } | { kind: 'draft'; draft: MealPrepDraft };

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
  const { tr, num } = usePrepText();
  const { intuitiveEatingMode } = useSettings();
  const { formatEnergyWithUnit } = useEnergyUnit();

  if (intuitiveEatingMode) return null;

  return (
    <PrepCaption>
      {tr(
        'suggestionNutrition',
        '{{energy}} · {{p}} g protein · {{c}} g carbs · {{f}} g fat · {{fiber}} g fiber',
        {
          energy: formatEnergyWithUnit(nutrients.calories * servings),
          p: num(nutrients.protein * servings),
          c: num(nutrients.carbs * servings),
          f: num(nutrients.fat * servings),
          fiber: num(nutrients.fiber * servings),
        }
      )}
    </PrepCaption>
  );
}

function Why({ reasons }: { reasons: MealPrepSuggestion['reasons'] }) {
  const { tr } = usePrepText();
  const { intuitiveEatingMode } = useSettings();
  const labels = {
    prepared: tr('suggestionReasonPrepared', 'A cooked portion is available'),
    'budget-fit': tr('suggestionReasonBudget', 'Fits your current meal budget'),
    'preferred-ingredient': tr('suggestionReasonPreferred', 'Uses an ingredient you prefer'),
    favorite: tr('suggestionReasonFavorite', 'One of your favorites'),
    recent: tr('suggestionReasonRecent', 'You used this recently'),
    saved: tr('suggestionReasonSaved', 'From your saved recipes'),
  };
  return (
    <>
      {reasons
        .filter((reason) => !intuitiveEatingMode || reason !== 'budget-fit')
        .map((reason) => (
          <PrepCaption key={reason}>{labels[reason]}</PrepCaption>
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
  const { tr } = usePrepText();
  const theme = useTheme();
  const [query, setQuery] = useState(name);
  const [found, setFound] = useState<Food[]>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [failed, setFailed] = useState(false);

  const run = async (work: () => Promise<void>) => {
    if (lock.current) return;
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
        label={tr('suggestionMatchSearch', 'Search local foods')}
        value={query}
        onChangeText={setQuery}
        editable={!busy}
        maxLength={120}
      />
      <TextButton
        label={tr('suggestionMatchFind', 'Find foods')}
        disabled={busy || query.trim().length < 2}
        onPress={() =>
          void run(async () => setFound(await FoodService.searchFoods(query.trim(), { limit: 6 })))
        }
      />
      {found?.length === 0 ? (
        <PrepCaption>{tr('suggestionMatchEmpty', 'No matching local foods')}</PrepCaption>
      ) : null}
      {found?.map((food) => (
        <TextButton
          key={food.id}
          label={food.name}
          disabled={busy}
          onPress={() => void run(() => onMatch(food.id))}
        />
      ))}
      {failed ? (
        <Text accessibilityRole="alert" style={{ color: theme.colors.status.error }}>
          {tr('suggestionMatchError', 'Could not use that food. Try a different record.')}
        </Text>
      ) : null}
      <TextButton
        label={tr('suggestionMatchClose', 'Done matching')}
        onPress={onClose}
        disabled={busy}
      />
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
  const { tr, num } = usePrepText();
  const labels = {
    matched: tr('suggestionIngredientMatched', 'Matched to a food record'),
    estimated: tr('suggestionIngredientEstimated', 'Estimated values. Review before saving.'),
    unresolved: tr('suggestionIngredientUnresolved', 'No food record or usable nutrition values'),
  };
  return (
    <View className="gap-2">
      <PrepTitle>{tr('suggestionIngredients', 'Ingredients')}</PrepTitle>
      {draft.ingredients.map((ingredient, index) => (
        <PrepCard
          key={String(index)}
          title={tr('suggestionIngredientAmount', '{{name}} · {{grams}} g', {
            name: ingredient.name,
            grams: num((ingredient.grams * servings) / draft.servings),
          })}
          detail={labels[ingredient.status]}
        >
          {ingredient.providerName ? <PrepCaption>{ingredient.providerName}</PrepCaption> : null}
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
              label={tr('suggestionMatchIngredient', 'Choose a saved food')}
              disabled={disabled || matching !== undefined}
              onPress={() => onMatch(index)}
            />
          ) : null}
        </PrepCard>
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
  const { tr, t, dateLabel, num } = usePrepText();
  const theme = useTheme();
  const { isAiConfigured } = useSettings();
  const [results, setResults] = useState<Status>();
  const [retry, setRetry] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [pinned, setPinned] = useState(false);
  const [review, setReview] = useState<Review>();
  const [matching, setMatching] = useState<number>();
  const [portion, setPortion] = useState('1');
  const [writing, setWriting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<'draft' | 'save' | 'occupied'>();
  const [noLongerOpen, setNoLongerOpen] = useState(false);
  const saveLock = useRef(false);
  const request = useRef<AbortController | null>(null);
  const unavailable = occupied || noLongerOpen;

  useEffect(() => {
    if (unavailable) return;
    let current = true;
    void getMealPrepSuggestions({ date, mealType, ...filters }).then(
      (matches) => {
        if (current) setResults({ matches });
      },
      () => {
        if (current) setResults({ error: true });
      }
    );
    return () => {
      current = false;
    };
  }, [date, mealType, filters, retry, unavailable]);

  useEffect(() => () => request.current?.abort(), []);

  const matches = results && 'matches' in results ? results.matches : [];
  const candidate = matches[cursor];
  const size = positiveNumber(portion);
  const max = review?.kind === 'local' ? (review.candidate.availableServings ?? 100) : 20;
  const min = review?.kind === 'draft' ? 0.05 : 0.01;
  const canSave =
    !unavailable &&
    !writing &&
    matching === undefined &&
    !!size &&
    size >= min &&
    size <= max &&
    (review?.kind !== 'draft' ||
      review.draft.ingredients.every((item) => item.status !== 'unresolved'));

  const generate = async () => {
    if (unavailable || request.current || !isAiConfigured) return;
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
      if (controller.signal.aborted) return;
      setPortion('1');
      setReview({ kind: 'draft', draft });
    } catch {
      if (!controller.signal.aborted) setError('draft');
    } finally {
      if (request.current === controller) {
        request.current = null;
        if (!controller.signal.aborted) setGenerating(false);
      }
    }
  };

  const discardGeneration = () => {
    request.current?.abort();
    request.current = null;
    setGenerating(false);
  };

  const save = async () => {
    if (!review || !size || !canSave || saveLock.current) return;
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
      title={review ? tr('suggestionReview', 'Review meal') : tr('suggestMeal', 'Suggest a meal')}
      onClose={review ? resetReview : onClose}
      closable={!writing}
      footer={
        review ? (
          <View className="px-4 pb-5">
            <Button
              label={tr('suggestionSave', 'Add to plan')}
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
              label={tr('suggestionBack', 'Back to suggestions')}
              disabled={writing}
              onPress={resetReview}
            />
            <PrepCard
              title={review.kind === 'draft' ? review.draft.name : review.candidate.name}
              detail={mealLabel ? `${dateLabel(date)} · ${mealLabel}` : dateLabel(date)}
              icon={review.kind === 'draft' ? WandSparkles : Utensils}
            >
              {review.kind === 'local' ? <Why reasons={review.candidate.reasons} /> : null}
              {review.kind === 'draft' && review.draft.instructions ? (
                <PrepCaption>{review.draft.instructions}</PrepCaption>
              ) : null}
              <PrepCaption>
                {tr('suggestionSaveNotice', 'Adds one planned meal. Nothing is logged as eaten.')}
              </PrepCaption>
            </PrepCard>
            <TextInput
              label={tr('suggestionServings', 'How many servings?')}
              value={portion}
              editable={!writing}
              inputMode="decimal"
              onChangeText={setPortion}
              maxLength={14}
            />
            {size !== undefined && size > max ? (
              <PrepCaption>
                {tr('suggestionPortionLimit', 'Available servings: {{amount}}', {
                  amount: num(max),
                })}
              </PrepCaption>
            ) : null}
            {review.kind === 'local' && size ? (
              <Summary
                nutrients={review.candidate.nutrients}
                servings={size / review.candidate.servings}
              />
            ) : null}
            {review.kind === 'draft' ? (
              <>
                {review.draft.nutrients && size ? (
                  <Summary nutrients={review.draft.nutrients} servings={size} />
                ) : null}
                <DraftIngredients
                  draft={review.draft}
                  servings={size ?? 1}
                  disabled={writing}
                  matching={matching}
                  onMatch={setMatching}
                  onChange={(draft) =>
                    setReview((current) =>
                      current?.kind === 'draft' && current.draft === review.draft
                        ? { kind: 'draft', draft }
                        : current
                    )
                  }
                />
                {review.draft.ingredients.some((item) => item.status === 'unresolved') ? (
                  <PrepCaption>
                    {tr(
                      'suggestionUnresolvedHelp',
                      'Match each unresolved ingredient to a saved food before adding this draft to the plan.'
                    )}
                  </PrepCaption>
                ) : null}
              </>
            ) : null}
          </>
        ) : (
          <>
            {selection}
            {unavailable ? (
              <PrepCard
                title={tr(
                  'suggestionOccupied',
                  'That slot already has a meal. Choose an open slot.'
                )}
              />
            ) : (
              <>
                {results === undefined ? (
                  <ActivityIndicator color={theme.colors.accent.primary} />
                ) : null}
                {results && 'error' in results ? (
                  <PrepCard title={tr('suggestionLoadError', 'Could not load suggestions')}>
                    <TextButton
                      label={tr('retry', 'Try again')}
                      onPress={() => {
                        setResults(undefined);
                        setRetry((value) => value + 1);
                      }}
                    />
                  </PrepCard>
                ) : null}
                {results && 'matches' in results && matches.length === 0 ? (
                  <PrepCard title={tr('suggestionEmpty', 'No saved meals match this slot')}>
                    <PrepCaption>
                      {tr(
                        'suggestionEmptyHelp',
                        'Try different preferences, choose another slot, or leave this meal unplanned.'
                      )}
                    </PrepCaption>
                  </PrepCard>
                ) : null}
                {candidate ? (
                  <PrepCard
                    title={candidate.name}
                    icon={candidate.kind === 'batch' ? Box : Utensils}
                  >
                    <Why reasons={candidate.reasons} />
                    <Summary nutrients={candidate.nutrients} servings={1} />
                    <View className="flex-row flex-wrap gap-3">
                      <TextButton
                        label={tr('suggestionSwap', 'Swap')}
                        icon={ArrowRightLeft}
                        disabled={pinned || matches.length < 2}
                        onPress={() => setCursor((index) => (index + 1) % matches.length)}
                      />
                      <TextButton
                        label={pinned ? tr('suggestionUnpin', 'Unpin') : tr('suggestionPin', 'Pin')}
                        icon={pinned ? LockOpen : Lock}
                        accessibilityState={{ selected: pinned }}
                        onPress={() => setPinned((value) => !value)}
                      />
                    </View>
                    {pinned ? (
                      <PrepCaption>
                        {tr('suggestionPinned', 'Pinned while viewing these results.')}
                      </PrepCaption>
                    ) : null}
                    <Button
                      label={tr('suggestionReview', 'Review meal')}
                      width="full"
                      disabled={generating}
                      onPress={() => {
                        setError(undefined);
                        setPortion(String(candidate.servings));
                        setReview({ kind: 'local', candidate });
                      }}
                    />
                  </PrepCard>
                ) : null}
                {isAiConfigured ? (
                  <PrepCard title={tr('suggestionAi', 'Draft a new idea')} icon={WandSparkles}>
                    <PrepCaption>
                      {tr(
                        'suggestionAiNotice',
                        'Sends this slot and your preferences to your AI provider. Review ingredients and any estimates before saving.'
                      )}
                    </PrepCaption>
                    {generating ? (
                      <View className="flex-row flex-wrap items-center gap-2">
                        <ActivityIndicator color={theme.colors.accent.primary} />
                        <TextButton
                          label={tr('suggestionCancelDraft', 'Cancel draft request')}
                          onPress={discardGeneration}
                        />
                      </View>
                    ) : (
                      <TextButton
                        label={tr('suggestionAi', 'Draft a new idea')}
                        onPress={() => void generate()}
                      />
                    )}
                  </PrepCard>
                ) : (
                  <PrepCaption>
                    {tr(
                      'suggestionAiUnavailable',
                      'Saved suggestions work offline. AI drafts need a configured provider.'
                    )}
                  </PrepCaption>
                )}
              </>
            )}
          </>
        )}
        {review && occupied ? (
          <PrepCaption>
            {tr('suggestionOccupied', 'That slot already has a meal. Choose an open slot.')}
          </PrepCaption>
        ) : null}
        {error ? (
          <Text accessibilityRole="alert" style={{ color: theme.colors.status.error }}>
            {error === 'draft'
              ? tr(
                  'suggestionDraftError',
                  'Could not draft a meal. Check your AI connection or choose a saved meal.'
                )
              : error === 'occupied'
                ? tr('suggestionOccupied', 'That slot already has a meal. Choose an open slot.')
                : tr(
                    'suggestionSaveError',
                    'Could not save this meal. Check the available portion and try again.'
                  )}
          </Text>
        ) : null}
      </View>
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
  const { tr } = usePrepText();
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
          <PrepDate label={tr('suggestionDate', 'Meal date')} date={date} onChange={setDate} />
          <PrepMealTypes value={mealType} onChange={setMealType} />
          <TextButton
            label={tr('suggestionFilters', 'Food preferences')}
            accessibilityState={{ expanded: showFilters }}
            onPress={() => setShowFilters((value) => !value)}
          />
          {showFilters ? (
            <View className="gap-3">
              <TextInput
                label={tr('suggestionLikes', 'Ingredients you like')}
                value={likes}
                maxLength={240}
                onChangeText={setLikes}
              />
              <TextInput
                label={tr('suggestionAvoids', 'Ingredients to leave out')}
                value={avoids}
                maxLength={240}
                onChangeText={setAvoids}
              />
              <PrepCaption>
                {tr(
                  'suggestionFiltersHelp',
                  'Separate ingredients with commas. Always check ingredients yourself for allergies.'
                )}
              </PrepCaption>
              <TextButton
                label={tr('suggestionApplyFilters', 'Apply preferences')}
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
