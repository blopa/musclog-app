import { Images, Info } from 'lucide-react-native';
import { SkinBox, SkinPressable } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, Text, View } from 'react-native';
import type { BubbleProps } from 'react-native-gifted-chat';

import { ChatMealCard } from '@/components/cards/ChatMealCard';
import { ChatWorkoutCard } from '@/components/cards/ChatWorkoutCard';
import { ChatWorkoutCompletedCard } from '@/components/cards/ChatWorkoutCompletedCard';
import { ChatMealPlanCarousel } from '@/components/chat/ChatMealPlanCarousel';
import { ChatPlanStatus } from '@/components/chat/ChatPlanStatus';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import type { ExtendedIMessage } from '@/hooks/useChatMessages';
import type { Theme } from '@/theme';
import { formatTimeInTimezone } from '@/utils/calendarDate';
import type { CoachContextReport } from '@/utils/coachContext/contextSources';
import { FALLBACK_EXERCISE_IMAGE } from '@/utils/exerciseImage';

export type CoachMessageActions = {
  onViewWorkoutDetails?: (workoutLogId: string) => void;
  onViewMealDetails?: (meal: ExtendedIMessage['meal'], mealIndex: number) => void;
  onSeeAllMeals?: () => void;
  onViewMuscles?: (workoutLogId: string, workoutName: string) => void;
  onReviewPlan?: (message: ExtendedIMessage) => void;
  onLongPress?: (message: ExtendedIMessage) => void;
  onGoToSettings?: () => void;
  onShowContext?: (report: CoachContextReport) => void;
};

export function CoachMessageImage({ uri, theme }: { uri?: string; theme: Theme }) {
  const [hasError, setHasError] = useState(false);

  if (!uri) {
    return null;
  }

  if (hasError) {
    return (
      <View
        style={{
          width: 150,
          height: 100,
          borderRadius: 8,
          backgroundColor: theme.colors.background.card,
          alignItems: 'center',
          justifyContent: 'center',
          margin: 3,
        }}
      >
        <Images size={24} color={theme.colors.text.tertiary} />
      </View>
    );
  }

  return (
    <ZoomableThumbnail uri={uri}>
      <Image
        source={{ uri }}
        style={{
          width: 150,
          height: 100,
          borderRadius: 8,
          margin: 3,
        }}
        resizeMode="cover"
        onError={() => setHasError(true)}
      />
    </ZoomableThumbnail>
  );
}

function CoachMessageText({
  currentMessage,
  theme,
}: {
  currentMessage?: ExtendedIMessage;
  theme: Theme;
}) {
  const ownInk = isPlated(theme.skin) ? theme.skin.tones.primary.ink : theme.colors.text.onAccent;

  return (
    <Text
      style={{
        fontSize: theme.typography.fontSize.sm,
        lineHeight: theme.typography.lineHeight.normal * theme.typography.fontSize.sm,
        color: currentMessage?.user._id === 1 ? ownInk : theme.colors.text.primary,
      }}
    >
      {currentMessage?.text}
    </Text>
  );
}

export function CoachMessageCustomView({
  bubbleProps,
  actions,
}: {
  bubbleProps: BubbleProps<ExtendedIMessage>;
  actions: CoachMessageActions;
}) {
  const { currentMessage } = bubbleProps;

  if (currentMessage?.workoutCompleted) {
    const completed = currentMessage.workoutCompleted;

    return (
      <View className="mt-2 w-full pr-4">
        <ChatWorkoutCompletedCard
          {...completed}
          onViewDetails={
            actions.onViewWorkoutDetails
              ? () => actions.onViewWorkoutDetails?.(completed.workoutLogId)
              : undefined
          }
          onViewMuscles={
            actions.onViewMuscles
              ? () => actions.onViewMuscles?.(completed.workoutLogId, completed.workoutName)
              : undefined
          }
        />
      </View>
    );
  }

  if (currentMessage?.workout) {
    return (
      <View className="mt-2 w-full pr-4">
        <ChatWorkoutCard
          title={currentMessage.workout.title}
          duration={currentMessage.workout.duration}
          level={currentMessage.workout.level}
          exerciseCount={currentMessage.workout.exerciseCount}
          calories={currentMessage.workout.calories}
          image={FALLBACK_EXERCISE_IMAGE}
          onStartWorkout={() => {
            // TODO: Implement workout start functionality from coach modal (one day, maybe)
          }}
        />
      </View>
    );
  }

  if (currentMessage?.meal) {
    const meal = currentMessage.meal;

    return (
      <View className="mt-2 w-full pr-4">
        <ChatMealCard
          meals={meal.meals}
          onViewDetails={(mealIndex) => actions.onViewMealDetails?.(meal, mealIndex)}
        />
      </View>
    );
  }

  if (currentMessage?.workoutPlan) {
    return (
      <ChatPlanStatus
        kind="workoutPlan"
        isDraft={currentMessage.workoutPlan.draft !== undefined}
        onReview={() => actions.onReviewPlan?.(currentMessage)}
      />
    );
  }

  if (currentMessage?.mealPlan) {
    const { draft, meals } = currentMessage.mealPlan;
    const review = () => actions.onReviewPlan?.(currentMessage);

    return (
      <>
        {meals ? (
          <ChatMealPlanCarousel meals={meals} onSeeAll={draft ? review : actions.onSeeAllMeals} />
        ) : null}
        <ChatPlanStatus kind="mealPlan" isDraft={draft !== undefined} onReview={review} />
      </>
    );
  }

  return null;
}

export type CoachMessageBubbleProps = {
  bubbleProps: BubbleProps<ExtendedIMessage>;
  theme: Theme;
  locale: string;
  coachName: string;
  actions: CoachMessageActions;
  goToSettingsLabel?: string;
  contextLabel?: string;
};

export function CoachMessageBubble({
  bubbleProps,
  theme,
  locale,
  coachName,
  actions,
  goToSettingsLabel,
  contextLabel,
}: CoachMessageBubbleProps) {
  const { t } = useTranslation();
  const { currentMessage, user } = bubbleProps;
  const isUser = user && currentMessage?.user._id === user._id;

  const longPressActions = [{ name: 'longpress', label: t('common.a11y.moreOptions') }];
  const handleAccessibilityAction = () => {
    if (currentMessage) {
      actions.onLongPress?.(currentMessage);
    }
  };

  if (isUser) {
    return (
      <Pressable
        className="ml-auto mr-0 max-w-[85%] items-end"
        accessible={!currentMessage?.workout}
        accessibilityActions={longPressActions}
        onAccessibilityAction={handleAccessibilityAction}
        onLongPress={() => currentMessage && actions.onLongPress?.(currentMessage)}
        delayLongPress={350}
      >
        {!!currentMessage?.image ? (
          <CoachMessageImage uri={currentMessage.image} theme={theme} />
        ) : null}
        {!!currentMessage?.text ? (
          <SkinBox
            tone="success"
            className="rounded-card rounded-br-tag bg-accent-primary px-[16px] py-[12px]"
          >
            <CoachMessageText currentMessage={currentMessage} theme={theme} />
          </SkinBox>
        ) : null}
        {!!currentMessage?.workout ? (
          <CoachMessageCustomView bubbleProps={bubbleProps} actions={{}} />
        ) : null}
        {!!currentMessage?.createdAt ? (
          <Text
            className="mr-1 mt-1 text-right text-xs"
            style={{ color: theme.colors.text.tertiary }}
          >
            {formatTimeInTimezone(new Date(currentMessage.createdAt).getTime(), undefined, locale)}
          </Text>
        ) : null}
      </Pressable>
    );
  }

  const hasCustomView = Boolean(
    currentMessage?.workoutCompleted ||
    currentMessage?.workout ||
    currentMessage?.meal ||
    currentMessage?.workoutPlan ||
    currentMessage?.mealPlan
  );

  const hasNestedControls =
    hasCustomView ||
    Boolean(currentMessage?.showSettingsButton && actions.onGoToSettings) ||
    Boolean(currentMessage?.contextReport && actions.onShowContext);

  return (
    <Pressable
      className="ml-0 mr-auto max-w-full items-start"
      accessible={!hasNestedControls}
      accessibilityActions={longPressActions}
      onAccessibilityAction={handleAccessibilityAction}
      onLongPress={() => currentMessage && actions.onLongPress?.(currentMessage)}
      delayLongPress={350}
    >
      <Text className="mb-1 ml-1 text-xs" style={{ color: theme.colors.text.secondary }}>
        {coachName}
      </Text>
      {!!currentMessage?.image ? (
        <CoachMessageImage uri={currentMessage.image} theme={theme} />
      ) : null}
      {!!currentMessage?.text && !currentMessage?.workoutCompleted ? (
        <SkinBox className="max-w-[85%] rounded-card rounded-bl-tag bg-bg-cardElevated px-[16px] py-[12px]">
          <CoachMessageText currentMessage={currentMessage} theme={theme} />
        </SkinBox>
      ) : null}
      {currentMessage?.showSettingsButton && actions.onGoToSettings ? (
        <SkinPressable
          tone="primary"
          accessibilityRole="button"
          onPress={actions.onGoToSettings}
          className="mt-2 rounded-full px-4 py-2 active:opacity-70"
          style={{ backgroundColor: theme.colors.accent.primary, alignSelf: 'flex-start' }}
        >
          <Text
            style={{
              color: isPlated(theme.skin)
                ? theme.skin.tones.primary.ink
                : theme.colors.text.onAccent,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: '600',
            }}
          >
            {goToSettingsLabel}
          </Text>
        </SkinPressable>
      ) : null}
      {hasCustomView ? (
        <CoachMessageCustomView bubbleProps={bubbleProps} actions={actions} />
      ) : null}
      {currentMessage?.contextReport && actions.onShowContext ? (
        <Pressable
          onPress={() =>
            actions.onShowContext?.(currentMessage.contextReport as CoachContextReport)
          }
          accessibilityRole="button"
          accessibilityLabel={contextLabel}
          hitSlop={16}
          className="ml-1 mt-1"
        >
          <Info size={14} color={theme.colors.text.tertiary} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}
