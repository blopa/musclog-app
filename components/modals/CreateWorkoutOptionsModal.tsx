import { Bot, Dumbbell, Library, PlusCircle, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { NewWorkoutCard } from '@/components/cards/NewWorkoutCard';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

import { FullScreenModal } from './FullScreenModal';

type CreateWorkoutOptionsModalProps = {
  visible: boolean;
  onClose: () => void;
  onGenerateWithAi: () => void;
  onCreateEmptyTemplate: () => void;
  onBrowseTemplates: () => void;
  onStartFreeTraining?: () => void;
  onBuildWithExternalAi?: () => void;
  isAiEnabled?: boolean;
};

export function CreateWorkoutOptionsModal({
  visible,
  onClose,
  onGenerateWithAi,
  onCreateEmptyTemplate,
  onBrowseTemplates,
  onStartFreeTraining,
  onBuildWithExternalAi,
  isAiEnabled = false,
}: CreateWorkoutOptionsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const displayFont = useDisplayFont();
  const plated = isPlated(theme.skin);

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('workouts.createWorkoutOptionsModal.header')}
      scrollable={true}
    >
      {plated ? null : (
        <View style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
          <View
            style={{
              position: 'absolute',
              top: theme.offset.glowLarge,
              right: theme.offset.glowLarge,
              width: theme.size['300'],
              height: theme.size['300'],
              borderRadius: theme.borderRadius['150'],
              backgroundColor: theme.colors.accent.primary20,
              opacity: theme.colors.opacity.subtle,
            }}
          />
          <View
            style={{
              position: 'absolute',
              bottom: theme.offset.glowLarge,
              left: theme.offset.glowLarge,
              width: theme.size['250'],
              height: theme.size['250'],
              borderRadius: theme.borderRadius['125'],
              backgroundColor: theme.colors.status.indigo10,
              opacity: theme.colors.opacity.subtle,
            }}
          />
        </View>
      )}

      <View
        style={{
          flex: 1,
          paddingHorizontal: theme.spacing.padding.xl,
          paddingTop: theme.spacing.padding.xl,
          paddingBottom: theme.spacing.padding['3xl'],
        }}
      >
        <View style={{ marginBottom: theme.spacing.padding['2xl'] }}>
          <Text
            style={[
              {
                fontSize: theme.typography.fontSize['3xl'],
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.text.primary,
                lineHeight: theme.typography.fontSize['3xl'] * 1.2,
              },
              displayFont,
            ]}
          >
            {t('workouts.createWorkoutOptionsModal.title')}
          </Text>
          <Text
            style={{
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.medium,
              color: theme.colors.text.secondary,
              marginTop: theme.spacing.padding.xs,
            }}
          >
            {t('workouts.createWorkoutOptionsModal.subtitle')}
          </Text>
        </View>

        <View style={{ gap: theme.spacing.gap.base }}>
          {onStartFreeTraining ? (
            <NewWorkoutCard
              stickerTone="primary"
              stickerTilt={-3}
              renderIcon={(ink) => (
                <Dumbbell
                  size={theme.iconSize.xl}
                  color={plated ? ink : theme.colors.accent.primary}
                />
              )}
              title={t('freeTraining.startFreeTraining')}
              subtitle={t('freeTraining.startFreeTrainingSubtitle')}
              onPress={onStartFreeTraining}
            />
          ) : null}
          {isAiEnabled ? (
            <NewWorkoutCard
              stickerTone="lilac"
              stickerTilt={2}
              renderIcon={(ink) => (
                <Sparkles
                  size={theme.iconSize.lg}
                  color={plated ? ink : theme.colors.text.primary}
                />
              )}
              title={t('workouts.createWorkoutOptions.generateWithAi')}
              subtitle={t('workouts.createWorkoutOptions.generateWithAiSubtitle')}
              onPress={onGenerateWithAi}
            />
          ) : null}

          {onBuildWithExternalAi ? (
            <NewWorkoutCard
              stickerTone="cyan"
              stickerTilt={2}
              renderIcon={(ink) => (
                <Bot size={theme.iconSize.xl} color={plated ? ink : theme.colors.text.secondary} />
              )}
              title={t('workouts.createWorkoutOptions.externalAi')}
              subtitle={t('workouts.createWorkoutOptions.externalAiSubtitle')}
              onPress={onBuildWithExternalAi}
            />
          ) : null}

          <NewWorkoutCard
            stickerTone="yellow"
            stickerTilt={-2}
            renderIcon={(ink) => (
              <PlusCircle
                size={theme.iconSize.xl}
                color={plated ? ink : theme.colors.text.secondary}
              />
            )}
            title={t('workouts.createWorkoutOptions.createFromEmptyTemplate')}
            subtitle={t('workouts.createWorkoutOptions.createFromEmptyTemplateSubtitle')}
            onPress={onCreateEmptyTemplate}
          />

          <NewWorkoutCard
            stickerTone="orange"
            stickerTilt={3}
            renderIcon={(ink) => (
              <Library
                size={theme.iconSize.xl}
                color={plated ? ink : theme.colors.text.secondary}
              />
            )}
            title={t('workouts.createWorkoutOptions.browseTemplates')}
            subtitle={t('workouts.createWorkoutOptions.browseTemplatesSubtitle')}
            onPress={onBrowseTemplates}
          />
        </View>
      </View>
    </FullScreenModal>
  );
}
