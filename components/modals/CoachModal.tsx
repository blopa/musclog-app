import NetInfo from '@react-native-community/netinfo';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import i18n, { type TFunction } from 'i18next';
import {
  Copy,
  Dumbbell,
  Flag,
  Images,
  Info,
  Paperclip,
  Send as SendIcon,
  Share2,
  SlidersHorizontal,
  Trash2,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Image,
  type ImageSourcePropType,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  BubbleProps,
  Composer,
  ComposerProps,
  GiftedChat,
  InputToolbar,
  InputToolbarProps,
  SendProps,
} from 'react-native-gifted-chat';
import Animated from 'react-native-reanimated';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { ChatMealCard } from '@/components/cards/ChatMealCard';
import { ChatWorkoutCard } from '@/components/cards/ChatWorkoutCard';
import { ChatWorkoutCompletedCard } from '@/components/cards/ChatWorkoutCompletedCard';
import { ChatMealPlanCarousel } from '@/components/chat/ChatMealPlanCarousel';
import { ChatPlanStatus } from '@/components/chat/ChatPlanStatus';
import { CoachContextSheet } from '@/components/coach/CoachContextSheet';
import { COACH_INTENTIONS, intentionNeedsCloudAi } from '@/components/coach/coachIntentions';
import { coachStatusBadge } from '@/components/coach/coachStatusBadge';
import { SkinBox, SkinPressable } from '@/components/skin/SkinBox';
import { HeaderMenuButton } from '@/components/theme/HeaderMenuButton';
import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import {
  CHAT_INTENTIONS,
  type ChatIntention,
  type ConversationContext,
  TRACK_MEAL,
} from '@/constants/chat';
import { useCoachPersona } from '@/context/CoachPersonaContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { useUnreadChat } from '@/context/UnreadChatContext';
import { ChatService } from '@/database/services/ChatService';
import { MuscleService } from '@/database/services/MuscleService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { type ExtendedIMessage, useChatMessages } from '@/hooks/useChatMessages';
import { useConversationTransition } from '@/hooks/useConversationTransition';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useHostedWaitCue } from '@/hooks/useHostedWaitCue';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { sendAiReplyReport } from '@/services/aiReplyReport';
import type { Theme } from '@/theme';
import { getAppBuildInfo } from '@/utils/appBuildInfo';
import { formatTimeInTimezone } from '@/utils/calendarDate';
import { systemConfirmsCopy } from '@/utils/clipboardFeedback';
import { type TrackMealIngredient } from '@/utils/coachAI';
import { type CoachContextReport } from '@/utils/coachContext/contextSources';
import { FALLBACK_EXERCISE_IMAGE } from '@/utils/exerciseImage';
import { longPressHaptic } from '@/utils/feedbackHaptics';
import { buildAiReplyReportMailto } from '@/utils/feedbackLinks';
import { createThumbnail } from '@/utils/file';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { pickAndCropImageFromGallery } from '@/utils/galleryImagePicker';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import { isPlated } from '@/utils/skin';
import { prepareWorkoutPlan } from '@/utils/workoutAI';
import { isPerformedWorkoutSet } from '@/utils/workoutSetCompletion';

import { CoachQuickSettingsModal } from './CoachQuickSettingsModal';
import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';
import { LogMealModal } from './LogMealModal';
import { MealPlanReviewModal } from './MealPlanReviewModal';
import PastWorkoutDetailModal from './PastWorkoutDetailModal';
import { WorkoutMusclesModal } from './WorkoutMusclesModal';
import { WorkoutPlanReviewModal } from './WorkoutPlanReviewModal';

function attachmentFromBase64(base64: string): { uri: string; base64: string } {
  return {
    uri: base64.startsWith('data:') ? base64 : `data:image/jpeg;base64,${base64}`,
    base64,
  };
}

const getPendingIntentionDisplayText = (pendingIntention: ChatIntention, t: TFunction): string =>
  t(COACH_INTENTIONS[pendingIntention].bannerLabelKey);

const getConversationContextBackgroundColor = (
  conversationContext: string,
  theme: Theme
): string => {
  switch (conversationContext) {
    case 'general':
      return 'transparent';
    case 'exercise':
      return theme.colors.status.info20;
    case 'nutrition':
      return theme.colors.accent.primary20;
    default:
      return theme.colors.background.primary;
  }
};

const getConversationContextIcon = (
  conversationContext: string,
  theme: Theme
): { Icon: typeof Zap | typeof Dumbbell | typeof UtensilsCrossed; color: string } => {
  switch (conversationContext) {
    case 'general':
      return { Icon: Zap, color: theme.colors.background.hairline };
    case 'exercise':
      return { Icon: Dumbbell, color: theme.colors.status.info };
    case 'nutrition':
      return { Icon: UtensilsCrossed, color: theme.colors.accent.primary };
    default:
      return { Icon: Zap, color: theme.colors.background.hairline };
  }
};

const renderMessageText = (props: any, theme: Theme) => {
  const ownInk = isPlated(theme.skin) ? theme.skin.tones.primary.ink : theme.colors.text.onAccent;

  return (
    <Text
      style={{
        fontSize: theme.typography.fontSize.sm,
        lineHeight: theme.typography.lineHeight.normal * theme.typography.fontSize.sm,
        color: props.currentMessage?.user._id === 1 ? ownInk : theme.colors.text.primary,
      }}
    >
      {props.currentMessage?.text}
    </Text>
  );
};

const MessageImage = ({ props, theme }: { props: any; theme: Theme }) => {
  const [hasError, setHasError] = useState(false);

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
    <ZoomableThumbnail uri={props.currentMessage.image}>
      <Image
        source={{ uri: props.currentMessage.image }}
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
};

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

const renderCustomView = (
  props: BubbleProps<ExtendedIMessage>,
  onViewWorkoutDetails?: (workoutLogId: string) => void,
  onViewMealDetails?: (meal: ExtendedIMessage['meal'], mealIndex: number) => void,
  onSeeAllMeals?: () => void,
  onViewMuscles?: (workoutLogId: string, workoutName: string) => void,
  onReviewPlan?: (message: ExtendedIMessage) => void
) => {
  const { currentMessage } = props;
  if (currentMessage?.workoutCompleted) {
    return (
      <View className="mt-2 w-full pr-4">
        <ChatWorkoutCompletedCard
          {...currentMessage.workoutCompleted}
          onViewDetails={
            onViewWorkoutDetails
              ? () => onViewWorkoutDetails(currentMessage.workoutCompleted!.workoutLogId)
              : undefined
          }
          onViewMuscles={
            onViewMuscles
              ? () =>
                  onViewMuscles(
                    currentMessage.workoutCompleted!.workoutLogId,
                    currentMessage.workoutCompleted!.workoutName
                  )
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
    return (
      <View className="mt-2 w-full pr-4">
        <ChatMealCard
          meals={currentMessage.meal.meals}
          onViewDetails={(mealIndex) => onViewMealDetails?.(currentMessage.meal!, mealIndex)}
        />
      </View>
    );
  }

  if (currentMessage?.workoutPlan) {
    return (
      <ChatPlanStatus
        kind="workoutPlan"
        isDraft={currentMessage.workoutPlan.draft !== undefined}
        onReview={() => onReviewPlan?.(currentMessage)}
      />
    );
  }

  if (currentMessage?.mealPlan) {
    const { draft, meals } = currentMessage.mealPlan;
    const review = () => onReviewPlan?.(currentMessage);

    return (
      <>
        {meals ? (
          <ChatMealPlanCarousel meals={meals} onSeeAll={draft ? review : onSeeAllMeals} />
        ) : null}
        <ChatPlanStatus kind="mealPlan" isDraft={draft !== undefined} onReview={review} />
      </>
    );
  }

  return null;
};

const renderBubble = (
  props: BubbleProps<ExtendedIMessage>,
  theme: Theme,
  conversationContext: string,
  locale: string,
  coachName: string,
  onViewWorkoutDetails?: (workoutLogId: string) => void,
  onLongPress?: (message: ExtendedIMessage) => void,
  onViewMealDetails?: (meal: ExtendedIMessage['meal'], mealIndex: number) => void,
  onGoToSettings?: () => void,
  goToSettingsLabel?: string,
  onSeeAllMeals?: () => void,
  onViewMuscles?: (workoutLogId: string, workoutName: string) => void,
  onShowContext?: (report: CoachContextReport) => void,
  contextLabel?: string,
  onReviewPlan?: (message: ExtendedIMessage) => void
) => {
  const { currentMessage, user } = props;
  const isUser = user && currentMessage?.user._id === user._id;

  if (isUser) {
    return (
      <Pressable
        className="ml-auto mr-0 max-w-[85%] items-end"
        onLongPress={() => currentMessage && onLongPress?.(currentMessage)}
        delayLongPress={350}
      >
        {!!currentMessage?.image ? <MessageImage props={props} theme={theme} /> : null}
        {!!currentMessage?.text ? (
          <SkinBox
            tone="success"
            className="rounded-card rounded-br-tag bg-accent-primary px-[16px] py-[12px]"
          >
            {renderMessageText(props, theme)}
          </SkinBox>
        ) : null}
        {!!currentMessage?.workout ? renderCustomView(props) : null}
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
  } else {
    return (
      <Pressable
        className="ml-0 mr-auto max-w-full items-start"
        onLongPress={() => currentMessage && onLongPress?.(currentMessage)}
        delayLongPress={350}
      >
        <Text className="mb-1 ml-1 text-xs" style={{ color: theme.colors.text.secondary }}>
          {coachName}
        </Text>
        {!!currentMessage?.image ? <MessageImage props={props} theme={theme} /> : null}
        {!!currentMessage?.text && !currentMessage?.workoutCompleted ? (
          <SkinBox className="max-w-[85%] rounded-card rounded-bl-tag bg-bg-cardElevated px-[16px] py-[12px]">
            {renderMessageText(props, theme)}
          </SkinBox>
        ) : null}
        {currentMessage?.showSettingsButton && onGoToSettings ? (
          <SkinPressable
            tone="primary"
            onPress={onGoToSettings}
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
        {currentMessage?.workoutCompleted ||
        currentMessage?.workout ||
        currentMessage?.meal ||
        currentMessage?.workoutPlan ||
        currentMessage?.mealPlan
          ? renderCustomView(
              props,
              onViewWorkoutDetails,
              onViewMealDetails,
              onSeeAllMeals,
              onViewMuscles,
              onReviewPlan
            )
          : null}
        {currentMessage?.contextReport && onShowContext ? (
          <Pressable
            onPress={() => onShowContext(currentMessage.contextReport as CoachContextReport)}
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
};

const renderAvatar = (props: any, theme: Theme, avatarSource: ImageSourcePropType) => {
  if (props.currentMessage?.user._id === 1) {
    return null;
  }

  if (!props.currentMessage?.text && props.currentMessage?.workout) {
    return <View style={{ width: theme.size['8'] }} />;
  }

  if (props.currentMessage?.mealPlan) {
    return null;
  }

  return (
    <View className="mb-[4px] mr-[8px] h-[32px] w-[32px] overflow-hidden rounded-full">
      <Image
        source={avatarSource}
        style={{ width: theme.size['8'], height: theme.size['8'] }}
        resizeMode="cover"
      />
    </View>
  );
};

const renderDay = (props: any, t: TFunction, theme: Theme, locale: string) => {
  if (!props.currentMessage?.createdAt) {
    return null;
  }

  const date = new Date(props.currentMessage.createdAt);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  if (isToday) {
    return (
      <View className="my-6 items-center">
        <View className="rounded-tag bg-bg-card px-3 py-1">
          <Text className="text-xs font-medium" style={{ color: theme.colors.text.tertiary }}>
            {t('coach.todayAt', {
              time: formatTimeInTimezone(date.getTime(), undefined, locale),
            })}
          </Text>
        </View>
      </View>
    );
  }

  return null;
};

const renderSend = (
  props: SendProps<ExtendedIMessage>,
  theme: Theme,
  composerSeedText: string | null,
  hasAttachedImage: boolean,
  isSending: boolean
) => {
  const effectiveText = (composerSeedText ?? props.text ?? '').trim();
  const isDisabled = (!effectiveText && !hasAttachedImage) || isSending;

  return (
    <View className="ml-[8px] items-center justify-center self-end">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={i18n.t('common.a11y.send')}
        onPress={() => {
          if (!isDisabled && props.onSend) {
            props.onSend({ text: effectiveText }, true);
          }
        }}
        disabled={isDisabled}
        className="h-12 w-12 items-center justify-center rounded-full active:scale-90"
        style={{
          backgroundColor: isDisabled ? theme.colors.border.light : theme.colors.accent.primary,
          opacity: isDisabled ? 0.5 : 1,
        }}
      >
        {isSending ? (
          <ActivityIndicator size="small" color={theme.colors.text.tertiary} />
        ) : (
          <SendIcon
            size={theme.iconSize.lg}
            color={isDisabled ? theme.colors.text.tertiary : theme.colors.text.onAccent}
          />
        )}
      </Pressable>
    </View>
  );
};

type ComposerPropsWithText = ComposerProps & {
  text?: string;
  onTextChanged?: (text: string) => void;
};

function SeededComposer({
  props,
  t,
  theme,
  seedText,
  clearSeedText,
  onAttachFile,
  isImageAttachmentEnabled,
  resetKey,
}: {
  props: ComposerProps;
  t: TFunction;
  theme: Theme;
  seedText: string | null;
  clearSeedText: () => void;
  onAttachFile: () => void;
  isImageAttachmentEnabled: boolean;
  resetKey: number;
}) {
  const styles = getStyles(theme);
  const propsWithText = props as ComposerPropsWithText;

  useEffect(() => {
    if (seedText == null) {
      return;
    }

    propsWithText.textInputProps?.onChangeText?.(seedText);
    propsWithText.onTextChanged?.(seedText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedText]);

  const text = seedText !== null ? seedText : propsWithText.text;
  const onTextChanged = (newText: string) => {
    if (seedText !== null) {
      clearSeedText();
    }

    propsWithText.onTextChanged?.(newText);
    propsWithText.textInputProps?.onChangeText?.(newText);
  };

  return (
    <SkinBox
      nested
      className="flex-1 flex-row items-center rounded-card border border-border-light bg-bg-card pl-[4px]"
    >
      {isImageAttachmentEnabled ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.attachFile')}
          onPress={onAttachFile}
          className="mr-2 items-center justify-center p-2 active:scale-90"
          style={({ pressed }) => ({
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Paperclip size={theme.iconSize.md} color={theme.colors.text.tertiary} />
        </Pressable>
      ) : null}
      <Composer
        key={resetKey}
        {...({ ...props, text, onTextChanged } as ComposerProps)}
        textInputProps={{
          ...props.textInputProps,
          onChangeText: onTextChanged,
          style: [styles.composerTextInput, props.textInputProps?.style],
          placeholder: t('coach.placeholder'),
          placeholderTextColor: theme.colors.text.tertiary,
          multiline: true,
        }}
      />
    </SkinBox>
  );
}

const renderComposer = (
  props: ComposerProps,
  t: TFunction,
  theme: Theme,
  seedText: string | null,
  clearSeedText: () => void,
  onAttachFile: () => void,
  isImageAttachmentEnabled: boolean,
  resetKey: number
) => (
  <SeededComposer
    props={props}
    t={t}
    theme={theme}
    seedText={seedText}
    clearSeedText={clearSeedText}
    onAttachFile={onAttachFile}
    isImageAttachmentEnabled={isImageAttachmentEnabled}
    resetKey={resetKey}
  />
);

const renderInputToolbar = (
  props: InputToolbarProps<ExtendedIMessage>,
  theme: Theme,
  pendingIntention: ChatIntention | null,
  onClearIntention: () => void,
  attachedImage: { uri: string } | null,
  onRemoveImage: () => void,
  photoSendInProgress: boolean,
  t: TFunction
) => {
  const styles = getStyles(theme);

  return (
    <View>
      {attachedImage ? (
        <View className="px-4 py-2">
          <View
            className="relative h-20 w-20 rounded-control"
            style={{ backgroundColor: theme.colors.background.card }}
          >
            <ZoomableThumbnail uri={attachedImage.uri}>
              <Image
                source={{ uri: attachedImage.uri }}
                style={{ width: '100%', height: '100%', borderRadius: 8 }}
                resizeMode="cover"
              />
            </ZoomableThumbnail>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.a11y.removeImage')}
              disabled={photoSendInProgress}
              onPress={onRemoveImage}
              className="absolute -right-2 -top-2 rounded-full p-1 shadow-sm"
              style={{ backgroundColor: theme.colors.background.hairline }}
            >
              <X size={12} color={theme.colors.text.primary} />
            </Pressable>
          </View>
        </View>
      ) : null}
      {pendingIntention ? (
        <View className="px-4 py-2">
          <View
            className="flex-row items-center gap-1.5 rounded-tag px-3 py-1"
            style={{
              backgroundColor: theme.colors.accent.primary20,
              alignSelf: 'flex-start',
            }}
          >
            <View
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: theme.colors.accent.primary }}
            />
            <Text className="text-xs font-medium text-text-primary">
              {getPendingIntentionDisplayText(pendingIntention, t)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.a11y.remove')}
              disabled={photoSendInProgress}
              onPress={onClearIntention}
              className="p-0.5"
            >
              <X size={14} color={theme.colors.accent.primary} />
            </Pressable>
          </View>
        </View>
      ) : null}
      <InputToolbar
        {...props}
        containerStyle={styles.inputToolbarContainer}
        primaryStyle={styles.inputToolbarPrimary}
      />
    </View>
  );
};

type CoachModalProps = {
  visible: boolean;
  onClose: () => void;
  onOpenMyMeals: () => void;
  initialComposerText?: string;
  initialIntention?: ChatIntention;
};

const HOSTED_WAIT_KEYS = {
  working: 'premium.wait.working',
  busy: 'premium.wait.busy',
} as const;

export function CoachModal({
  visible,
  onClose,
  onOpenMyMeals,
  initialComposerText,
  initialIntention,
}: CoachModalProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const persona = useCoachPersona();
  const { aiProvider, isAiMealPhotoEnabled } = useSettings();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const insets = useAppSafeAreaInsets();
  const router = useRouter();

  const { conversationContext, handleChange } = useDebouncedSettings();
  const {
    messages,
    pendingCoachMessage,
    streamingMessage,
    replyPhase,
    pendingIntention,
    isSending,
    trackMealProgress,
    isLoading,
    isLoadingMore,
    hasMore,
    loadMore,
    sendMessage,
    clearHistory,
    deleteMessage,
    addPendingCoachMessage,
    clearPendingCoachMessage,
    failedMessageText,
    clearFailedMessageText,
    ephemeralErrorAsMessage,
    isCreditsError,
    markMealAsTracked,
    saveSuggestedWorkoutPlan,
    saveSuggestedMealPlan,
    setIntention,
    clearIntention,
    showConfetti,
  } = useChatMessages(conversationContext, initialIntention);

  const chatAreaStyle = useConversationTransition(conversationContext, isLoading);
  const { clearUnreadCount, unreadCountsByContext } = useUnreadChat();
  const { showSnackbar } = useSnackbar();
  const { shareText } = useNativeShareText();
  const [isOnline, setIsOnline] = useState(false);
  const [prefillText, setPrefillText] = useState<null | string>(initialComposerText ?? null);
  const [planUnderReview, setPlanUnderReview] = useSubModalState<ExtendedIMessage | null>(
    visible,
    null
  );
  const [selectedWorkoutId, setSelectedWorkoutId] = useSubModalState<string | null>(visible, null);
  const [isMusclesModalVisible, setIsMusclesModalVisible] = useSubModalVisibility(visible);
  const [musclesModalGroups, setMusclesModalGroups] = useSubModalState<string[]>(visible, []);
  const [musclesWorkoutName, setMusclesWorkoutName] = useState('');
  const [selectedMealForTracking, setSelectedMealForTracking] = useState<{
    messageId: string;
    mealIndex: number;
    mealTypeIdentifier: MealType;
    mealName?: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    ingredients: TrackMealIngredient[];
  } | null>(null);
  const [storedImage, setAttachedImage] = useKeyedState<{ uri: string; base64: string } | null>(
    () => null,
    [pendingIntention]
  );
  const attachedImage = pendingIntention === TRACK_MEAL ? storedImage : null;
  const [photoSent, setPhotoSent] = useState(false);
  const photoSendInProgress = isSending && (attachedImage !== null || photoSent);
  const [isMenuVisible, setIsMenuVisible] = useSubModalVisibility(visible);
  const [isQuickSettingsVisible, setIsQuickSettingsVisible] = useSubModalVisibility(visible);
  const [isClearHistoryModalVisible, setIsClearHistoryModalVisible] =
    useSubModalVisibility(visible);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [selectedMessage, setSelectedMessage] = useSubModalState<ExtendedIMessage | null>(
    visible,
    null
  );
  const [isDeleteMessageModalVisible, setIsDeleteMessageModalVisible] =
    useSubModalVisibility(visible);
  const [messageToDelete, setMessageToDelete] = useSubModalState<ExtendedIMessage | null>(
    visible,
    null
  );
  const [contextReport, setContextReport] = useState<CoachContextReport | null>(null);
  const [messageToReport, setMessageToReport] = useState<ExtendedIMessage | null>(null);
  const [isSendingReport, setIsSendingReport] = useState(false);
  const [isDeletingMessage, setIsDeletingMessage] = useState(false);
  const [composerResetKey, setComposerResetKey] = useState(0);

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected ?? false);
    });
  }, []);

  const statusBadge = coachStatusBadge(aiProvider, isOnline);
  const statusColor = {
    online: theme.colors.accent.primary,
    offline: theme.colors.status.error,
    onDevice: theme.colors.status.warning,
  }[statusBadge.tone];

  useEffect(() => {
    if (visible) {
      inBackground(clearUnreadCount(conversationContext), 'CoachModal.clearUnreadCount');
    }
  }, [visible, conversationContext, clearUnreadCount]);

  useKeepScreenAwake('coach-chat-sending', visible && isSending);

  // KeyboardAvoidingView doesn't work reliably inside a Modal on either platform.
  // We manually track the keyboard height and apply it as padding instead.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });

    const hide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const isWaitingForReply = isSending && !streamingMessage;
  const hostedWaitLine = useHostedWaitCue(aiProvider === 'hosted' && isWaitingForReply);

  const displayMessages = [
    ...(streamingMessage ? [streamingMessage] : []),
    ...(ephemeralErrorAsMessage ? [ephemeralErrorAsMessage] : []),
    ...(pendingCoachMessage ? [pendingCoachMessage] : []),
    ...messages,
  ];

  const onSend = useCallback(
    (newMessages: ExtendedIMessage[] = []) => {
      const text = newMessages[0]?.text;
      const image = attachedImage?.base64;
      if (!isSending && (text || image)) {
        setPrefillText(null);
        void sendMessage(text ?? '', image).then((returnedImage) => {
          if (returnedImage) {
            setAttachedImage(attachmentFromBase64(returnedImage));
          }
        });
        setPhotoSent(!!image);
        setAttachedImage(null);
        setComposerResetKey((k) => k + 1);
      }
    },
    [sendMessage, attachedImage, isSending, setAttachedImage]
  );

  const parkIntentionPrompt = useCallback(
    (intention: ChatIntention) => {
      const { idPrefix, promptKey } = COACH_INTENTIONS[intention];

      addPendingCoachMessage({
        _id: `${idPrefix}-${Date.now()}`,
        text: t(promptKey),
        createdAt: new Date(),
        user: { _id: 2 },
      });
    },
    [addPendingCoachMessage, t]
  );

  const armIntention = useCallback(
    async (intention: ChatIntention) => {
      await setIntention(intention);
      parkIntentionPrompt(intention);
    },
    [setIntention, parkIntentionPrompt]
  );

  const disarmIntention = useCallback(async () => {
    await clearIntention();
    clearPendingCoachMessage();
  }, [clearIntention, clearPendingCoachMessage]);

  const toggleIntention = useCallback(
    (intention: ChatIntention) =>
      pendingIntention === intention ? disarmIntention() : armIntention(intention),
    [armIntention, disarmIntention, pendingIntention]
  );

  useEffect(() => {
    if (initialIntention) {
      parkIntentionPrompt(initialIntention);
    }
  }, [initialIntention, parkIntentionPrompt]);

  const composerSeedText = failedMessageText ?? prefillText;
  const clearComposerSeed = useCallback(() => {
    clearFailedMessageText();
    setPrefillText(null);
  }, [clearFailedMessageText]);

  const handleClearIntention = useCallback(async () => {
    await disarmIntention();
    setAttachedImage(null);
  }, [disarmIntention, setAttachedImage]);

  const handleAttachFile = useCallback(async () => {
    try {
      const croppedPath = await pickAndCropImageFromGallery();
      if (!croppedPath) {
        return;
      }

      const { uri, base64 } = await createThumbnail(croppedPath, 300);

      setAttachedImage({
        uri,
        base64: base64 || '',
      });
    } catch (error) {
      console.error('Error picking image:', error);
      showSnackbar('error', t('coach.errors.filePickFailed'));
    }
  }, [setAttachedImage, showSnackbar, t]);

  const handleViewWorkoutDetails = useCallback(
    (workoutLogId: string) => {
      setSelectedWorkoutId(workoutLogId);
    },
    [setSelectedWorkoutId]
  );

  const handleViewMuscles = useCallback(
    async (workoutLogId: string, workoutName: string) => {
      try {
        const { exercises, sets } = await WorkoutService.getWorkoutWithDetails(workoutLogId);
        const performedExerciseIds = new Set(
          sets.filter(isPerformedWorkoutSet).map((set) => set.exerciseId)
        );

        const performedExercises = exercises.filter((exercise) =>
          performedExerciseIds.has(exercise.id)
        );

        const exerciseIds = performedExercises.map((exercise) => exercise.id);
        const musclesByExercise = await MuscleService.getMusclesForExercises(exerciseIds);

        let muscleNames: string[];
        if (musclesByExercise.size > 0) {
          muscleNames = [
            ...new Set(
              Array.from(musclesByExercise.values())
                .flat()
                .map((m) => m.name)
            ),
          ];
        } else {
          muscleNames = [
            ...new Set(performedExercises.map((e) => e.muscleGroup).filter(Boolean) as string[]),
          ];
        }

        setMusclesWorkoutName(workoutName);
        setMusclesModalGroups(muscleNames);
        setIsMusclesModalVisible(true);
      } catch (err) {
        console.error('Failed to load workout muscles:', err);
      }
    },
    [setIsMusclesModalVisible, setMusclesModalGroups]
  );

  const handleViewMealDetails = useCallback((meal: ExtendedIMessage['meal'], mealIndex: number) => {
    if (!meal) {
      return;
    }

    const entry = meal.meals[mealIndex];
    if (!entry) {
      return;
    }

    setSelectedMealForTracking({
      messageId: meal.messageId,
      mealIndex,
      mealTypeIdentifier: entry.mealType,
      mealName: entry.mealName,
      calories: entry.calories,
      protein: entry.protein,
      carbs: entry.carbs,
      fats: entry.fats,
      ingredients: entry.ingredients,
    });
  }, []);

  const handleGoToSettings = useCallback(() => {
    onClose();
    router.navigate('/app/settings');
  }, [onClose, router]);

  const handleSeeAllMeals = useCallback(() => {
    onClose();
    onOpenMyMeals();
  }, [onClose, onOpenMyMeals]);

  const handleMessageLongPress = useCallback(
    (message: ExtendedIMessage) => {
      longPressHaptic();
      setSelectedMessage(message);
    },
    [setSelectedMessage]
  );

  const messageMenuItems = useMemo(
    () =>
      selectedMessage
        ? [
            {
              icon: Copy,
              iconColor: theme.colors.text.primary,
              title: t('coach.message.copy'),
              description: t('coach.message.copyDesc'),
              // eslint-disable-next-line @typescript-eslint/no-misused-promises
              onPress: async () => {
                setSelectedMessage(null);
                await Clipboard.setStringAsync(selectedMessage.text ?? '');
                if (!systemConfirmsCopy()) {
                  showSnackbar('success', t('coach.message.copied'));
                }
              },
            },
            {
              icon: Share2,
              iconColor: theme.colors.text.primary,
              title: t('coach.message.share'),
              description: t('coach.message.shareDesc'),
              onPress: () => {
                setSelectedMessage(null);
                shareText(selectedMessage.text ?? '').catch(() => {});
              },
            },
            ...(selectedMessage.user?._id === 2
              ? [
                  {
                    icon: Flag,
                    iconColor: theme.colors.text.primary,
                    title: t('coach.message.report'),
                    description: t('coach.message.reportDesc'),
                    onPress: () => {
                      setSelectedMessage(null);
                      setMessageToReport(selectedMessage);
                    },
                  },
                ]
              : []),
            {
              icon: Trash2,
              iconColor: theme.colors.status.error50,
              title: t('coach.message.delete'),
              description: t('coach.message.deleteDesc'),
              titleColor: theme.colors.status.error50,
              onPress: () => {
                setMessageToDelete(selectedMessage);
                setSelectedMessage(null);
                setIsDeleteMessageModalVisible(true);
              },
            },
          ]
        : [],
    [
      selectedMessage,
      setIsDeleteMessageModalVisible,
      setMessageToDelete,
      setSelectedMessage,
      shareText,
      showSnackbar,
      t,
      theme.colors.status.error50,
      theme.colors.text.primary,
    ]
  );

  const mealForLogMealModal = useMemo(() => {
    if (!selectedMealForTracking) {
      return undefined;
    }

    const rawIngredients = selectedMealForTracking.ingredients.map((i) => i.name).join(', ');

    const ingredientsDesc =
      rawIngredients.length > 80 ? `${rawIngredients.substring(0, 77)}...` : rawIngredients;

    const mealLabel =
      selectedMealForTracking.mealTypeIdentifier.charAt(0).toUpperCase() +
      selectedMealForTracking.mealTypeIdentifier.slice(1);

    const totalIngredientGrams = selectedMealForTracking.ingredients.reduce(
      (sum, i) => sum + i.grams,
      0
    );

    return {
      name: selectedMealForTracking.mealName ?? ingredientsDesc,
      type: mealLabel,
      calories: selectedMealForTracking.calories,
      protein: selectedMealForTracking.protein,
      carbs: selectedMealForTracking.carbs,
      fat: selectedMealForTracking.fats,
      grams: totalIngredientGrams > 0 ? totalIngredientGrams : 100,
    };
  }, [selectedMealForTracking]);

  const handleShareHistory = useCallback(async () => {
    try {
      const records = await ChatService.getMessagesByContext(conversationContext);
      if (!records.length) {
        showSnackbar('error', t('coach.share.noMessages'));
        return;
      }

      const sorted = [...records].sort((a, b) => a.createdAt - b.createdAt);
      const header = t('coach.share.title');
      const youLabel = t('coach.you');
      const coachLabel = persona.name;

      const lines: string[] = [header, ''];

      for (const record of sorted) {
        const senderLabel = record.sender === 'user' ? youLabel : coachLabel;
        const timestamp = new Date(record.createdAt).toLocaleString(
          i18n.resolvedLanguage ?? i18n.language
        );
        lines.push(
          t('coach.share.historyLine', {
            timestamp,
            sender: senderLabel,
            message: record.message,
          })
        );
      }

      await shareText(lines.join('\n'));
    } catch (err) {
      handleError(err, 'CoachModal.handleShareHistory', {
        snackbarMessage: t('coach.share.failed'),
      });
    }
  }, [
    conversationContext,
    i18n.resolvedLanguage,
    i18n.language,
    persona.name,
    shareText,
    showSnackbar,
    t,
  ]);

  const handleClearHistoryPress = useCallback(() => {
    setIsMenuVisible(false);
    setIsClearHistoryModalVisible(true);
  }, [setIsClearHistoryModalVisible, setIsMenuVisible]);

  const handleQuickSettingsPress = useCallback(() => {
    setIsMenuVisible(false);
    setIsQuickSettingsVisible(true);
  }, [setIsMenuVisible, setIsQuickSettingsVisible]);

  const handleConfirmClearHistory = useCallback(async () => {
    setIsClearingHistory(true);
    await flushLoadingPaint();
    try {
      await clearHistory(conversationContext);
    } catch (err) {
      handleError(err, 'CoachModal.handleConfirmClearHistory', {
        snackbarMessage: t('coach.errors.generalError'),
      });
    } finally {
      setIsClearingHistory(false);
    }
  }, [clearHistory, conversationContext, t]);

  const handleConfirmDeleteMessage = useCallback(async () => {
    if (!messageToDelete) {
      return;
    }

    const id = messageToDelete._id;
    setIsDeletingMessage(true);
    await flushLoadingPaint();
    try {
      await deleteMessage(id);
    } catch (err) {
      handleError(err, 'CoachModal.handleConfirmDeleteMessage', {
        snackbarMessage: t('coach.errors.generalError'),
      });
    } finally {
      setIsDeletingMessage(false);
    }
  }, [messageToDelete, deleteMessage, t]);

  const handleConfirmReport = useCallback(async () => {
    if (!messageToReport) {
      return;
    }

    const reply = messageToReport.text ?? '';
    const env = { ...getAppBuildInfo(), locale };
    setIsSendingReport(true);
    try {
      if (await sendAiReplyReport(reply, env)) {
        showSnackbar('success', t('coach.message.reportSent'));
        return;
      }

      await Linking.openURL(
        buildAiReplyReportMailto(env, {
          subject: t('coach.message.reportSubject'),
          intro: t('coach.message.reportIntro'),
          reply,
        })
      );
    } catch (error) {
      handleError(error, 'CoachModal.handleConfirmReport', {
        snackbarMessage: t('coach.errors.generalError'),
      });
    } finally {
      setIsSendingReport(false);
    }
  }, [messageToReport, locale, showSnackbar, t]);

  const headerMenuItems: BottomPopUpMenuItem[] = useMemo(
    () => [
      {
        icon: SlidersHorizontal,
        iconColor: theme.colors.accent.primary,
        title: t('coach.menu.quickSettings'),
        description: t('coach.menu.quickSettingsDesc'),
        onPress: handleQuickSettingsPress,
      },
      {
        icon: Share2,
        iconColor: theme.colors.text.primary,
        title: t('coach.menu.shareHistory'),
        description: t('coach.menu.shareHistoryDesc'),
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        onPress: handleShareHistory,
      },
      {
        icon: Trash2,
        iconColor: theme.colors.status.error50,
        title: t('coach.menu.clearHistory'),
        description: t('coach.menu.clearHistoryDesc'),
        titleColor: theme.colors.status.error50,
        onPress: handleClearHistoryPress,
      },
    ],
    [
      handleClearHistoryPress,
      handleQuickSettingsPress,
      handleShareHistory,
      t,
      theme.colors.accent.primary,
      theme.colors.status.error50,
      theme.colors.text.primary,
    ]
  );

  const renderAccessory = useCallback(() => {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="py-3"
        contentContainerStyle={{
          gap: theme.spacing.gap.sm,
          paddingHorizontal: theme.spacing.padding.base,
        }}
      >
        {CHAT_INTENTIONS.filter(
          (intention) => !intentionNeedsCloudAi(intention, aiProvider ?? '')
        ).map((intention) => {
          const { icon: Icon, iconColor, labelKey } = COACH_INTENTIONS[intention];
          const isArmed = pendingIntention === intention;

          return (
            <SkinPressable
              tone={isArmed ? 'primary' : 'neutral'}
              key={intention}
              disabled={photoSendInProgress}
              onPress={() => void toggleIntention(intention)}
              className="flex-row items-center gap-2 whitespace-nowrap rounded-full border bg-bg-card px-4 py-2 active:scale-95"
              style={{
                borderColor: isArmed ? theme.colors.accent.primary : theme.colors.border.light,
                borderWidth: isArmed ? 2 : 1,
                backgroundColor: isArmed
                  ? theme.colors.accent.primary10
                  : theme.colors.background.card,
              }}
            >
              <Icon size={theme.iconSize.md} color={iconColor(theme)} />
              <Text className="text-sm font-medium text-text-primary">{t(labelKey)}</Text>
            </SkinPressable>
          );
        })}
      </ScrollView>
    );
  }, [aiProvider, pendingIntention, photoSendInProgress, t, theme, toggleIntention]);

  const headerRight = useMemo(
    () => <HeaderMenuButton onPress={() => setIsMenuVisible(true)} />,
    [setIsMenuVisible]
  );

  const gcRenderBubble = useCallback(
    (props: Parameters<typeof renderBubble>[0]) =>
      renderBubble(
        props,
        theme,
        conversationContext,
        locale,
        persona.name,
        handleViewWorkoutDetails,
        handleMessageLongPress,
        handleViewMealDetails,
        isCreditsError ? handleGoToSettings : undefined,
        isCreditsError ? t('coach.goToSettings') : undefined,
        handleSeeAllMeals,
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        handleViewMuscles,
        setContextReport,
        t('coach.contextInfo.button'),
        setPlanUnderReview
      ),
    [
      theme,
      conversationContext,
      handleViewWorkoutDetails,
      handleMessageLongPress,
      handleViewMealDetails,
      isCreditsError,
      handleGoToSettings,
      handleSeeAllMeals,
      handleViewMuscles,
      setContextReport,
      setPlanUnderReview,
      locale,
      persona.name,
      t,
    ]
  );
  const gcRenderAvatar = useCallback(
    (props: Parameters<typeof renderAvatar>[0]) => renderAvatar(props, theme, persona.avatarSource),
    [theme, persona.avatarSource]
  );

  const gcRenderCustomView = useCallback(
    (props: Parameters<typeof renderCustomView>[0]) =>
      renderCustomView(
        props,
        handleViewWorkoutDetails,
        handleViewMealDetails,
        handleSeeAllMeals,
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        handleViewMuscles,
        setPlanUnderReview
      ),
    [
      handleViewWorkoutDetails,
      handleViewMealDetails,
      handleSeeAllMeals,
      handleViewMuscles,
      setPlanUnderReview,
    ]
  );

  const gcRenderInputToolbar = useCallback(
    (props: Parameters<typeof renderInputToolbar>[0]) =>
      renderInputToolbar(
        props,
        theme,
        pendingIntention,
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        handleClearIntention,
        attachedImage,
        () => setAttachedImage(null),
        photoSendInProgress,
        t
      ),
    [
      theme,
      pendingIntention,
      handleClearIntention,
      attachedImage,
      photoSendInProgress,
      t,
      setAttachedImage,
    ]
  );

  const gcRenderComposer = useCallback(
    (props: Parameters<typeof renderComposer>[0]) =>
      renderComposer(
        props,
        t,
        theme,
        composerSeedText,
        clearComposerSeed,
        // eslint-disable-next-line @typescript-eslint/no-misused-promises
        handleAttachFile,
        pendingIntention === TRACK_MEAL && isAiMealPhotoEnabled && !photoSendInProgress,
        composerResetKey
      ),
    [
      t,
      theme,
      composerSeedText,
      clearComposerSeed,
      handleAttachFile,
      pendingIntention,
      isAiMealPhotoEnabled,
      photoSendInProgress,
      composerResetKey,
    ]
  );

  const gcRenderSend = useCallback(
    (props: Parameters<typeof renderSend>[0]) =>
      renderSend(
        props,
        theme,
        composerSeedText,
        !!attachedImage && pendingIntention === TRACK_MEAL,
        isSending
      ),
    [theme, composerSeedText, attachedImage, pendingIntention, isSending]
  );

  const gcRenderDay = useCallback(
    (props: Parameters<typeof renderDay>[0]) => renderDay(props, t, theme, locale),
    [t, theme, locale]
  );

  const gcRenderMessageImage = useCallback(
    (props: any) => <MessageImage props={props} theme={theme} />,
    [theme]
  );

  // TODO: implement using this
  const gcScrollToBottomComponent = useCallback(() => null, []);

  const contextIcon = useMemo(() => {
    const { Icon, color } = getConversationContextIcon(conversationContext, theme);
    return <Icon size={theme.iconSize.lg} color={color} />;
  }, [conversationContext, theme]);

  const conversationContextOptions = useMemo(
    () => [
      {
        value: 'general',
        label: t('coach.context.general'),
        badge: unreadCountsByContext.general,
        icon: (_selected: boolean, color: string) => <Zap size={theme.iconSize.sm} color={color} />,
      },
      {
        value: 'exercise',
        label: t('coach.context.exercise'),
        badge: unreadCountsByContext.exercise,
        icon: (_selected: boolean, color: string) => (
          <Dumbbell size={theme.iconSize.sm} color={color} />
        ),
      },
      {
        value: 'nutrition',
        label: t('coach.context.nutrition'),
        badge: unreadCountsByContext.nutrition,
        icon: (_selected: boolean, color: string) => (
          <UtensilsCrossed size={theme.iconSize.sm} color={color} />
        ),
      },
    ],
    [theme, t, unreadCountsByContext]
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('coach.title')}
      headerRight={headerRight}
      scrollable={false}
      showConfetti={showConfetti}
      confettiWithLoggy={false}
    >
      <View className="flex-1">
        <Animated.View
          style={{
            backgroundColor: getConversationContextBackgroundColor(conversationContext, theme),
            transitionProperty: 'backgroundColor',
            transitionDuration: 250,
          }}
        >
          <View
            className="flex-row items-center gap-3 border-b px-4 py-3"
            style={{ borderColor: theme.colors.border.light }}
          >
            <View className="relative">
              <Image
                source={persona.avatarSource}
                className="rounded-full"
                style={{
                  width: theme.size['10'],
                  height: theme.size['10'],
                  borderWidth: theme.borderWidth.medium,
                  borderColor: theme.colors.accent.primary40,
                }}
                resizeMode="cover"
              />
              <View
                className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2"
                style={{
                  backgroundColor: statusColor,
                  borderColor: theme.colors.background.primary,
                  borderWidth: theme.borderWidth.medium,
                }}
              />
            </View>
            <View className="flex-1">
              <View className="flex-row flex-wrap items-baseline gap-1.5">
                <Text className="text-lg font-semibold text-text-primary">{persona.name}</Text>
                <Text
                  className="text-sm font-medium"
                  style={{ color: theme.colors.text.secondary }}
                >
                  - {conversationContext.charAt(0).toUpperCase() + conversationContext.slice(1)}
                </Text>
              </View>
              <View className="flex-row items-center gap-1">
                <View
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: statusColor,
                  }}
                />
                <Text
                  className="text-xs font-medium"
                  style={{
                    color: statusColor,
                  }}
                >
                  {t(statusBadge.labelKey)}
                </Text>
              </View>
            </View>
            {contextIcon}
          </View>
        </Animated.View>

        <View className="border-b px-4 py-3" style={{ borderColor: theme.colors.border.light }}>
          <SegmentedControl
            options={conversationContextOptions}
            value={conversationContext}
            onValueChange={(value) => {
              if (!photoSendInProgress) {
                handleChange('conversationContext', value as ConversationContext);
              }
            }}
            variant="elevated"
          />
        </View>

        {replyPhase === 'reviewing' ? (
          <View
            className="border-b px-4 py-2"
            style={{ borderColor: theme.colors.border.light }}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
              {t('coach.reviewingReply')}
            </Text>
          </View>
        ) : null}

        {hostedWaitLine ? (
          <View
            className="border-b px-4 py-2"
            style={{ borderColor: theme.colors.border.light }}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
              {t(HOSTED_WAIT_KEYS[hostedWaitLine])}
            </Text>
          </View>
        ) : null}

        {trackMealProgress ? (
          <View
            className="border-b px-4 py-2"
            style={{ borderColor: theme.colors.border.light }}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
              {t(trackMealProgress.key, trackMealProgress.options ?? {})}
            </Text>
          </View>
        ) : null}

        {aiProvider === 'gateway' ? (
          <View
            className="border-b px-4 py-2"
            style={{ borderColor: theme.colors.border.light }}
            accessibilityRole="text"
          >
            <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
              {t('coach.freeTierNotice')}
            </Text>
          </View>
        ) : null}

        <Animated.View style={[{ flex: 1 }, chatAreaStyle]}>
          <View
            className="flex-1"
            style={
              keyboardHeight > 0 ? { paddingBottom: keyboardHeight - insets.bottom } : undefined
            }
          >
            <GiftedChat
              messages={displayMessages}
              onSend={onSend}
              user={{ _id: 1 }}
              isTyping={isWaitingForReply}
              renderBubble={gcRenderBubble}
              renderAvatar={gcRenderAvatar}
              renderCustomView={gcRenderCustomView}
              renderInputToolbar={gcRenderInputToolbar}
              renderComposer={gcRenderComposer}
              renderSend={gcRenderSend}
              renderAccessory={renderAccessory}
              renderDay={gcRenderDay}
              renderMessageImage={gcRenderMessageImage}
              scrollToBottomComponent={gcScrollToBottomComponent}
              minInputToolbarHeight={0}
              listProps={{
                contentContainerStyle: {
                  paddingBottom: theme.spacing.padding.base,
                  paddingHorizontal: theme.spacing.padding.base,
                },
                ListFooterComponent: hasMore ? (
                  <Pressable
                    onPress={loadMore}
                    disabled={isLoadingMore}
                    className="mb-4 items-center py-2"
                  >
                    {isLoadingMore ? (
                      <ActivityIndicator size="small" color={theme.colors.accent.primary} />
                    ) : (
                      <Text
                        className="text-sm font-medium"
                        style={{ color: theme.colors.accent.primary }}
                      >
                        {t('replaceExercise.loadMore')}
                      </Text>
                    )}
                  </Pressable>
                ) : null,
              }}
            />

            {keyboardHeight > 0 ? null : (
              <View
                className="px-4 py-2"
                style={{ backgroundColor: theme.colors.background.primary }}
              >
                <AiOutputNotice kind="chat" align="center" />
              </View>
            )}
          </View>
        </Animated.View>
      </View>

      <PastWorkoutDetailModal
        visible={!!selectedWorkoutId}
        onClose={() => setSelectedWorkoutId(null)}
        workoutId={selectedWorkoutId || undefined}
        allowDelete={false}
      />

      <WorkoutMusclesModal
        visible={isMusclesModalVisible}
        onClose={() => setIsMusclesModalVisible(false)}
        title={musclesWorkoutName || undefined}
        muscleGroups={musclesModalGroups}
      />

      <BottomPopUpMenu
        visible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        title={t('coach.menu.title')}
        items={headerMenuItems}
      />

      <CoachContextSheet
        visible={contextReport !== null}
        onClose={() => setContextReport(null)}
        report={contextReport}
      />

      <CoachQuickSettingsModal
        visible={isQuickSettingsVisible}
        onClose={() => setIsQuickSettingsVisible(false)}
      />

      <BottomPopUpMenu
        visible={!!selectedMessage}
        onClose={() => setSelectedMessage(null)}
        title={t('coach.message.menuTitle')}
        items={messageMenuItems}
      />

      <ConfirmationModal
        visible={isClearHistoryModalVisible}
        onClose={() => setIsClearHistoryModalVisible(false)}
        onConfirm={handleConfirmClearHistory}
        title={t('coach.confirmClear.title')}
        message={t('coach.confirmClear.message')}
        confirmLabel={t('common.delete')}
        variant="destructive"
        isLoading={isClearingHistory}
      />

      <ConfirmationModal
        visible={isDeleteMessageModalVisible || messageToReport !== null}
        onClose={() => {
          setIsDeleteMessageModalVisible(false);
          setMessageToDelete(null);
          setMessageToReport(null);
        }}
        onConfirm={messageToReport ? handleConfirmReport : handleConfirmDeleteMessage}
        title={messageToReport ? t('coach.message.report') : t('coach.message.delete')}
        message={messageToReport ? t('coach.message.reportConfirm') : t('coach.message.deleteDesc')}
        confirmLabel={messageToReport ? t('coach.message.reportSend') : t('common.delete')}
        variant={messageToReport ? 'primary' : 'destructive'}
        isLoading={isDeletingMessage || isSendingReport}
      />

      {selectedMealForTracking && mealForLogMealModal ? (
        <LogMealModal
          key={`log-meal-${selectedMealForTracking.messageId}-${selectedMealForTracking.mealIndex}`}
          visible
          onClose={() => setSelectedMealForTracking(null)}
          meal={mealForLogMealModal}
          ingredients={selectedMealForTracking.ingredients}
          initialMealType={selectedMealForTracking.mealTypeIdentifier}
          onLogMeal={async ({ date, time, mealType: logMealType, portionGrams, ingredients }) => {
            await markMealAsTracked(
              selectedMealForTracking.messageId,
              selectedMealForTracking.mealIndex,
              ingredients,
              date,
              logMealType,
              portionGrams,
              selectedMealForTracking.mealName ??
                t(`food.meals.${selectedMealForTracking.mealTypeIdentifier}`),
              time
            );
            setSelectedMealForTracking(null);
          }}
        />
      ) : null}

      {planUnderReview?.workoutPlan?.draft ? (
        <WorkoutPlanReviewModal
          source={planUnderReview.workoutPlan.draft}
          prepare={prepareWorkoutPlan}
          onClose={() => setPlanUnderReview(null)}
          onSave={(plan) => saveSuggestedWorkoutPlan(String(planUnderReview._id), plan)}
        />
      ) : null}

      {planUnderReview?.mealPlan?.draft ? (
        <MealPlanReviewModal
          draft={planUnderReview.mealPlan.draft}
          onClose={() => setPlanUnderReview(null)}
          onSave={(plan) => saveSuggestedMealPlan(String(planUnderReview._id), plan)}
        />
      ) : null}
    </FullScreenModal>
  );
}

// react-native-gifted-chat takes style objects for these, not className.
const getStyles = (theme: Theme) =>
  StyleSheet.create({
    composerTextInput: {
      fontSize: theme.typography.fontSize.base,
      color: theme.colors.text.primary,
      marginTop: theme.spacing.padding.sm,
      marginBottom: theme.spacing.padding.sm,
    },
    inputToolbarContainer: {
      backgroundColor: 'transparent',
      borderTopWidth: theme.borderWidth.none,
      paddingHorizontal: theme.spacing.padding.base,
      paddingBottom: theme.spacing.padding.sm,
    },
    inputToolbarPrimary: {
      alignItems: 'flex-end',
    },
  });
