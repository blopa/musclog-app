import { ArrowRight, ThumbsUp } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { Slider } from 'platework/src/components/Slider';
import { TextInput } from 'platework/src/components/TextInput';
import { Sticker } from 'platework/src/skin/Sticker';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useTheme } from '@/hooks/useTheme';
import { MAX_NOTE_LENGTH } from '@/utils/noteText';

type SessionFeedbackModalProps = {
  visible: boolean;
  onClose: () => void;
  error?: string;
  onSubmit?: (data: {
    difficulty: number;
    exhaustion: number;
    enjoyment: number;
    notes?: string;
  }) => void | Promise<void>;
};

type RatingSliderProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  leftLabel: string;
  rightLabel: string;
};

function RatingSlider({ label, value, onChange, leftLabel, rightLabel }: RatingSliderProps) {
  const theme = useTheme();
  // Web-specific styles to allow horizontal gestures on slider area
  const webSliderContainerStyle =
    Platform.OS === 'web'
      ? ({
          // Allow horizontal panning for slider, preventing browser swipe gesture
          touchAction: 'pan-x pan-y',
        } as any)
      : {};

  return (
    <View className="gap-3">
      <View className="flex-row items-end justify-between">
        <Text className="text-sm font-semibold text-text-primary">{label}</Text>
        <View className="flex-row items-baseline">
          <Text className="text-lg font-semibold" style={{ color: theme.colors.accent.primary }}>
            {value}
          </Text>
          <Text className="ml-1 text-xs font-normal text-text-secondary">/10</Text>
        </View>
      </View>

      <View className="mb-2" style={webSliderContainerStyle}>
        <Slider
          accessibilityLabel={label}
          value={value}
          min={1}
          max={10}
          onChange={onChange}
          trackColor={theme.colors.overlay.ink20}
          thumbColor={theme.colors.background.alwaysWhite}
        />
      </View>

      <View className="flex-row justify-between">
        <Text
          className="font-medium text-text-secondary"
          style={{ fontSize: theme.typography.fontSize.xs }}
        >
          {leftLabel}
        </Text>
        <Text
          className="font-medium text-text-secondary"
          style={{ fontSize: theme.typography.fontSize.xs }}
        >
          {rightLabel}
        </Text>
      </View>
    </View>
  );
}

export function SessionFeedbackModal({
  visible,
  onClose,
  onSubmit,
  error,
}: SessionFeedbackModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [difficulty, setDifficulty] = useState(7);
  const [exhaustion, setExhaustion] = useState(5);
  const [enjoyment, setEnjoyment] = useState(9);
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    await new Promise<void>((resolve) => setTimeout(resolve, 1));
    try {
      await (onSubmit?.({ difficulty, exhaustion, enjoyment, notes: notes.trim() || undefined }) ??
        Promise.resolve());
    } finally {
      setIsSubmitting(false);
    }
  };

  // Web-specific ScrollView styles to prevent browser gestures
  const webScrollViewStyle =
    Platform.OS === 'web'
      ? ({
          // Allow vertical scrolling but prevent horizontal browser gestures
          touchAction: 'pan-y',
        } as any)
      : {};

  const footer = (
    <View className="gap-3">
      <Button
        label={t('sessionFeedback.submit')}
        icon={ArrowRight}
        iconPosition="right"
        variant="accent"
        size="md"
        width="full"
        onPress={handleSubmit}
        loading={isSubmitting}
        disabled={isSubmitting}
      />
    </View>
  );

  const headerIcon = (
    <Sticker
      size={40}
      tilt={-4}
      flatClassName="h-10 w-10 items-center justify-center rounded-full"
      flatStyle={{ backgroundColor: theme.colors.tint.primary10 }}
      flatInk={theme.colors.accent.primary}
    >
      {(ink) => <ThumbsUp size={theme.iconSize.md} color={ink} />}
    </Sticker>
  );

  return (
    <BottomPopUpMenu
      visible={visible}
      title={t('sessionFeedback.title')}
      subtitle={t('sessionFeedback.subtitle')}
      headerIcon={headerIcon}
      footer={footer}
    >
      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        style={webScrollViewStyle}
        bottomOffset={16}
        contentContainerStyle={{
          paddingBottom: theme.spacing.padding.xl,
        }}
      >
        <View className="gap-8">
          {error ? (
            <Text accessibilityRole="alert" className="text-status-error">
              {error}
            </Text>
          ) : null}
          <RatingSlider
            label={t('sessionFeedback.difficulty')}
            value={difficulty}
            onChange={setDifficulty}
            leftLabel={t('sessionFeedback.easy')}
            rightLabel={t('sessionFeedback.extreme')}
          />

          <RatingSlider
            label={t('sessionFeedback.exhaustion')}
            value={exhaustion}
            onChange={setExhaustion}
            leftLabel={t('sessionFeedback.fresh')}
            rightLabel={t('sessionFeedback.drained')}
          />

          <RatingSlider
            label={t('sessionFeedback.enjoyment')}
            value={enjoyment}
            onChange={setEnjoyment}
            leftLabel={t('sessionFeedback.disliked')}
            rightLabel={t('sessionFeedback.loved')}
          />

          <TextInput
            label={t('sessionFeedback.notes')}
            value={notes}
            onChangeText={(text) => setNotes(text.slice(0, MAX_NOTE_LENGTH))}
            placeholder={t('sessionFeedback.notesPlaceholder')}
            multiline
            numberOfLines={3}
            selectTextOnFocus={false}
          />
        </View>
      </KeyboardAwareScrollView>
    </BottomPopUpMenu>
  );
}
