import { Camera, Check, ChevronDown, Dumbbell, Link } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { DraftRestoredNotice } from '@/components/DraftRestoredNotice';
import { SkinBox, SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { FieldError } from '@/components/theme/FieldError';
import { FormFooter } from '@/components/theme/FormFooter';
import { TextInput } from '@/components/theme/TextInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { type MuscleGroup } from '@/database/models';
import type Exercise from '@/database/models/Exercise';
import { ExerciseService } from '@/database/services/ExerciseService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useFieldErrors } from '@/hooks/useFieldErrors';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useFormFields } from '@/hooks/useFormFields';
import { useOpenSession } from '@/hooks/useOpenSession';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { fromStoredImage, toStoredImage } from '@/utils/drafts/draftImages';
import { type ExerciseDraft, exerciseDraftSchema } from '@/utils/drafts/schemas';
import { deleteExerciseImage, saveExerciseImage } from '@/utils/file';
import { pickAndCropImageFromGallery } from '@/utils/galleryImagePicker';
import { handleError } from '@/utils/handleError';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';

const PRIMARY_MUSCLES_KEYS: (MuscleGroup | 'legs' | 'arms' | 'core')[] = [
  'chest',
  'shoulders',
  'back',
  'legs',
  'arms',
  'core',
];
const SECONDARY_MUSCLES_KEYS: (MuscleGroup | 'abs' | 'forearms' | 'traps' | 'glutes')[] = [
  'triceps',
  'biceps',
  'abs',
  'forearms',
  'traps',
  'glutes',
];

type ExerciseFields = Omit<ExerciseDraft, 'image'> & { imageUri: string | undefined };

const BLANK_EXERCISE: ExerciseFields = {
  name: '',
  primaryMuscle: null,
  secondaryMuscles: [],
  isBodyweightOnly: false,
  imageUri: undefined,
  videoUrl: '',
};

type CreateExerciseModalProps = {
  visible: boolean;
  onClose: () => void;
  initialName?: string;
  onCreated?: (exercise: Exercise) => void;
};

export default function CreateExerciseModal(props: CreateExerciseModalProps) {
  const session = useOpenSession(props.visible);

  return <CreateExerciseForm key={session} {...props} />;
}

function CreateExerciseForm({
  visible,
  onClose,
  initialName: initialNameProp,
  onCreated,
}: CreateExerciseModalProps) {
  const theme = useTheme();
  const primaryInk = useSkinInk('primary');
  const { t } = useTranslation();
  const { errors, validate, clearError } = useFieldErrors<'name' | 'primaryMuscle'>(visible);
  const [isPickerVisible, setIsPickerVisible] = useSubModalVisibility(visible);
  const [isCreating, setIsCreating] = useSubModalVisibility(visible);
  const [showVideoInput, setShowVideoInput] = useSubModalVisibility(visible);
  const [form, setField, setForm] = useFormFields<ExerciseFields>(() => ({
    ...BLANK_EXERCISE,
    name: initialNameProp ?? '',
  }));
  const {
    name: exerciseName,
    primaryMuscle,
    secondaryMuscles,
    isBodyweightOnly,
    imageUri,
    videoUrl,
  } = form;
  const isDirty = useFormBaseline(form, { resetKeys: [] });
  const draftEnabled = !initialNameProp;
  const discardGuard = useDiscardGuard({
    visible,
    isDirty: isDirty && !draftEnabled,
    onDiscard: onClose,
  });

  const restoreDraft = ({ image, ...saved }: ExerciseDraft) => {
    setForm({ ...saved, imageUri: fromStoredImage(image) });
  };

  const { imageUri: draftImageUri, ...typedFields } = form;
  const draft = useFormDraft({
    kind: 'exercise',
    schema: exerciseDraftSchema,
    visible,
    enabled: draftEnabled,
    data: isDirty ? { ...typedFields, image: toStoredImage(draftImageUri) } : null,
    onRestore: restoreDraft,
  });

  const handleStartOver = async () => {
    draft.startOver();
    setForm(BLANK_EXERCISE);
    setShowVideoInput(false);
    if (imageUri) {
      await deleteExerciseImage(imageUri);
    }
  };

  const PRIMARY_MUSCLES = PRIMARY_MUSCLES_KEYS.map((value) => ({
    value,
    label: t(`exercises.createExercise.muscleGroups.primary.${value}`),
  }));

  const SECONDARY_MUSCLES = SECONDARY_MUSCLES_KEYS.map((value) => ({
    value,
    label: t(`exercises.createExercise.muscleGroups.secondary.${value}`),
  }));

  const handleCreateExercise = async () => {
    const isValid = validate({
      name: !exerciseName.trim() && t('exercises.createExercise.nameRequired'),
      primaryMuscle: !primaryMuscle && t('exercises.createExercise.primaryMuscleRequired'),
    });
    if (!isValid || !primaryMuscle) {
      return;
    }

    setIsCreating(true);
    try {
      const equipmentType = isBodyweightOnly ? 'bodyweight' : 'other';
      const exercise = await ExerciseService.createExercise(
        exerciseName.trim(),
        '',
        primaryMuscle as MuscleGroup,
        equipmentType,
        'compound',
        1.0,
        imageUri
      );
      draft.complete();
      onCreated?.(exercise);
      onClose();
    } catch (error) {
      handleError(error, 'CreateExerciseModal.handleSave', {
        snackbarMessage: t('exercises.createExercise.createError'),
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleUploadImage = async () => {
    try {
      const croppedPath = await pickAndCropImageFromGallery();
      if (!croppedPath) {
        return;
      }

      const permanentUri = await saveExerciseImage(croppedPath, imageUri);
      setField('imageUri', permanentUri);
    } catch (err) {
      handleError(err, 'CreateExerciseModal.handleUploadImage', {
        snackbarMessage: t('exercises.createExercise.createError'),
      });
    }
  };

  const handleVideoURL = () => {
    setShowVideoInput((prev) => !prev);
  };

  const toggleSecondaryMuscle = (muscle: string) => {
    setField('secondaryMuscles', (previous) =>
      previous.includes(muscle) ? previous.filter((m) => m !== muscle) : [...previous, muscle]
    );
  };

  const handleSelectPrimaryMuscle = (muscle: string) => {
    setField('primaryMuscle', muscle);
    clearError('primaryMuscle');
    setIsPickerVisible(false);
  };

  const primaryMuscleLabel = primaryMuscle
    ? PRIMARY_MUSCLES.find((m) => m.value === primaryMuscle)?.label ||
      t('exercises.createExercise.selectPrimaryMuscle')
    : t('exercises.createExercise.selectPrimaryMuscle');

  const pickerMenuItems = PRIMARY_MUSCLES.map((muscle) => ({
    icon: Dumbbell,
    selected: muscle.value === primaryMuscle,
    title: muscle.label,
    onPress: () => handleSelectPrimaryMuscle(muscle.value),
  }));

  return (
    <FullScreenModal
      visible={visible}
      onClose={discardGuard.requestClose}
      title={t('exercises.createExercise.title')}
      scrollable={false}
      footer={
        <FormFooter
          label={t('exercises.createExercise.createButton')}
          onPress={handleCreateExercise}
          loading={isCreating}
          disabled={isCreating}
        />
      }
    >
      <KeyboardAwareScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        bottomOffset={16}
      >
        <View
          className="px-4 pt-2"
          style={{ gap: theme.spacing.gap.xl, paddingBottom: theme.spacing.padding['4xl'] }}
        >
          {draft.restored ? <DraftRestoredNotice onStartOver={handleStartOver} /> : null}
          <View>
            <TextInput
              label={t('exercises.createExercise.exerciseName')}
              value={exerciseName}
              onChangeText={(value) => {
                setField('name', value);
                clearError('name');
              }}
              error={errors.name}
              placeholder={t('exercises.createExercise.exerciseNamePlaceholder')}
            />
          </View>

          <View style={{ gap: theme.spacing.gap.base }}>
            <Text className="text-lg font-semibold text-text-primary">
              {t('exercises.createExercise.muscleTarget')}
            </Text>

            <View className="gap-1.5">
              <Pressable onPress={() => setIsPickerVisible(true)}>
                <View className="flex-col gap-2">
                  <Text className="ml-1 text-sm font-medium text-text-secondary">
                    {t('exercises.createExercise.primaryMuscleGroup')}
                  </Text>
                  <SkinBox
                    className="h-14 w-full flex-row items-center justify-between rounded-control border bg-bg-card px-4"
                    style={{ borderColor: theme.colors.background.ink10 }}
                  >
                    <Text
                      className="font-medium"
                      style={{
                        color: primaryMuscle
                          ? theme.colors.text.primary
                          : theme.colors.text.tertiary,
                      }}
                    >
                      {primaryMuscleLabel}
                    </Text>
                    <ChevronIndicator
                      icon={ChevronDown}
                      size={theme.iconSize.lg}
                      color={theme.colors.text.tertiary}
                    />
                  </SkinBox>
                </View>
              </Pressable>
              <FieldError message={errors.primaryMuscle} />
            </View>

            <View style={{ gap: theme.spacing.gap.sm }}>
              <Text className="ml-1 text-sm font-medium text-text-secondary">
                {t('exercises.createExercise.secondaryMuscles')}
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {SECONDARY_MUSCLES.map((muscle) => {
                  const isSelected = secondaryMuscles.includes(muscle.value);
                  return (
                    <SkinPressable
                      tone={isSelected ? 'primary' : 'neutral'}
                      key={muscle.value}
                      onPress={() => toggleSecondaryMuscle(muscle.value)}
                      className="rounded-full border px-4 py-2"
                      style={{
                        backgroundColor: isSelected
                          ? theme.colors.accent.primary20
                          : theme.colors.background.tint,
                        borderColor: isSelected
                          ? theme.colors.accent.primary + '80'
                          : 'transparent',
                      }}
                    >
                      <Text
                        className="text-sm font-medium"
                        style={{
                          color: isSelected
                            ? (primaryInk ?? theme.colors.accent.primary)
                            : theme.colors.text.primary,
                          fontWeight: isSelected ? '600' : '500',
                        }}
                      >
                        {muscle.label}
                      </Text>
                    </SkinPressable>
                  );
                })}
              </View>
            </View>
          </View>

          <ToggleInput
            items={[
              {
                key: 'bodyweight',
                label: t('exercises.createExercise.bodyweightOnly'),
                subtitle: t('exercises.createExercise.bodyweightOnlySubtitle'),
                value: isBodyweightOnly,
                onValueChange: (value) => setField('isBodyweightOnly', value),
              },
            ]}
          />

          <View style={{ gap: theme.spacing.gap.md }}>
            <Text className="text-lg font-semibold text-text-primary">
              {t('exercises.createExercise.addVisuals')}
            </Text>
            <View className="flex-row gap-4">
              <SkinPressable
                tone={imageUri ? 'primary' : 'neutral'}
                onPress={handleUploadImage}
                className="flex-1 flex-col items-center justify-center gap-2 rounded-control border-2 border-dashed p-4"
                style={{
                  borderColor: imageUri
                    ? theme.colors.accent.primary
                    : theme.colors.background.ink10,
                  backgroundColor: imageUri
                    ? theme.colors.accent.primary10
                    : theme.colors.background.cardElevated,
                  overflow: 'hidden',
                }}
              >
                {imageUri ? (
                  <Image
                    source={{ uri: imageUri }}
                    style={{ width: 48, height: 48, borderRadius: theme.borderRadius.sm }}
                  />
                ) : (
                  <Camera size={theme.iconSize.xl} color={theme.colors.text.tertiary} />
                )}
                <Text
                  className="text-xs font-medium"
                  style={{
                    color: imageUri
                      ? (primaryInk ?? theme.colors.accent.primary)
                      : theme.colors.text.secondary,
                  }}
                >
                  {imageUri
                    ? t('exercises.createExercise.imageSelected')
                    : t('exercises.createExercise.uploadImage')}
                </Text>
              </SkinPressable>
              <SkinPressable
                tone={videoUrl ? 'primary' : 'neutral'}
                onPress={handleVideoURL}
                className="flex-1 flex-col items-center justify-center gap-2 rounded-control border-2 border-dashed p-4"
                style={{
                  borderColor: videoUrl
                    ? theme.colors.accent.primary
                    : theme.colors.background.ink10,
                  backgroundColor: videoUrl
                    ? theme.colors.accent.primary10
                    : theme.colors.background.cardElevated,
                }}
              >
                {videoUrl ? (
                  <Check
                    size={theme.iconSize.xl}
                    color={primaryInk ?? theme.colors.accent.primary}
                  />
                ) : (
                  <Link size={theme.iconSize.xl} color={theme.colors.text.tertiary} />
                )}
                <Text
                  className="text-xs font-medium"
                  style={{
                    color: videoUrl
                      ? (primaryInk ?? theme.colors.accent.primary)
                      : theme.colors.text.secondary,
                  }}
                >
                  {videoUrl
                    ? t('exercises.createExercise.videoURLSet')
                    : t('exercises.createExercise.videoURL')}
                </Text>
              </SkinPressable>
            </View>
            {showVideoInput ? (
              <TextInput
                label={t('exercises.createExercise.videoURL')}
                value={videoUrl}
                onChangeText={(value) => setField('videoUrl', value)}
                placeholder="https://youtube.com/..."
                icon={<Link size={theme.iconSize.md} color={theme.colors.text.tertiary} />}
              />
            ) : null}
          </View>
        </View>
      </KeyboardAwareScrollView>

      <BottomPopUpMenu
        visible={isPickerVisible}
        onClose={() => setIsPickerVisible(false)}
        title={t('exercises.createExercise.primaryMuscleGroup')}
        items={pickerMenuItems}
      />
      <DiscardChangesModal {...discardGuard.confirmationProps} />
    </FullScreenModal>
  );
}
