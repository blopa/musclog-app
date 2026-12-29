import { ImagePlus, Trash2 } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { TextInput } from 'platework/src/components/TextInput';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { type Dispatch, type SetStateAction, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import {
  CUSTOM_PERSONA_NAME_MAX,
  CUSTOM_PERSONA_VOICE_MAX,
  type CustomCoachPersona,
} from '@/constants/coachPersonas';
import { useCoachPersonaPicker } from '@/hooks/useCoachPersonaPicker';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { useTheme } from '@/hooks/useTheme';
import { coachAvatarSource } from '@/utils/coachPersonaAvatar';
import { validateInputSafety } from '@/utils/promptSanitizer';

type CustomCoachPersonaModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function CustomCoachPersonaModal({ visible, onClose }: CustomCoachPersonaModalProps) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { persona, saveCustomPersona, pickAvatar } = useCoachPersonaPicker();

  const [draft, setDraft] = useKeyedState<CustomCoachPersona>(() => persona.custom, [visible]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isDirty = useFormBaseline(draft, { resetKeys: [visible] });
  const guard = useDiscardGuard({ visible, isDirty, onDiscard: onClose });

  const isIncomplete = !draft.name.trim() || !draft.voice.trim();

  const handlePickAvatar = async () => {
    const avatar = await pickAvatar();
    if (avatar) {
      setDraft((current) => ({ ...current, avatar }));
    }
  };

  const handleSave = async () => {
    if (!validateInputSafety(draft.name).isSafe || !validateInputSafety(draft.voice).isSafe) {
      setError(t('coach.personaPicker.custom.errorUnsafe'));
      return;
    }

    setError(null);
    setIsSaving(true);
    const saved = await saveCustomPersona(draft);
    setIsSaving(false);

    if (saved) {
      onClose();
    }
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={guard.requestClose}
      title={t('coach.personaPicker.custom.title')}
      footer={
        <View className="flex-row gap-4">
          <Button
            label={t('common.cancel')}
            onPress={guard.requestClose}
            variant="outline"
            width="flex-1"
          />
          <Button
            label={t('coach.personaPicker.custom.save')}
            onPress={handleSave}
            disabled={isIncomplete || isSaving}
            variant="accent"
            width="flex-1"
          />
        </View>
      }
    >
      {visible ? (
        <CustomCoachPersonaFields
          draft={draft}
          setDraft={setDraft}
          error={error}
          onPickAvatar={handlePickAvatar}
          formatInteger={formatInteger}
        />
      ) : null}
      <DiscardChangesModal {...guard.confirmationProps} />
    </BottomPopUp>
  );
}

type CustomCoachPersonaFieldsProps = {
  draft: CustomCoachPersona;
  setDraft: Dispatch<SetStateAction<CustomCoachPersona>>;
  error: string | null;
  onPickAvatar: () => Promise<void>;
  formatInteger: (value: number) => string;
};

function CustomCoachPersonaFields({
  draft,
  setDraft,
  error,
  onPickAvatar,
  formatInteger,
}: CustomCoachPersonaFieldsProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View className="gap-6 p-6">
      <View className="flex-row items-center gap-4">
        <Image
          source={coachAvatarSource('custom', draft.avatar)}
          style={{
            width: theme.size['16'],
            height: theme.size['16'],
            borderRadius: theme.borderRadius.full,
          }}
          resizeMode="cover"
        />
        <View className="flex-1 gap-2">
          <Button
            label={
              draft.avatar
                ? t('coach.personaPicker.custom.avatarChange')
                : t('coach.personaPicker.custom.avatarPick')
            }
            onPress={onPickAvatar}
            variant="outline"
            icon={ImagePlus}
          />
          {draft.avatar ? (
            <Button
              label={t('coach.personaPicker.custom.avatarRemove')}
              onPress={() => setDraft((current) => ({ ...current, avatar: '' }))}
              variant="outline"
              icon={Trash2}
            />
          ) : null}
        </View>
      </View>

      <TextInput
        label={t('coach.personaPicker.custom.nameLabel')}
        value={draft.name}
        onChangeText={(name) => setDraft((current) => ({ ...current, name }))}
        placeholder={t('coach.personaPicker.custom.namePlaceholder')}
        maxLength={CUSTOM_PERSONA_NAME_MAX}
        required
      />

      <View className="gap-2">
        <TextInput
          label={t('coach.personaPicker.custom.voiceLabel')}
          value={draft.voice}
          onChangeText={(voice) => setDraft((current) => ({ ...current, voice }))}
          placeholder={t('coach.personaPicker.custom.voicePlaceholder')}
          multiline
          numberOfLines={5}
          maxLength={CUSTOM_PERSONA_VOICE_MAX}
          required
        />
        <Text className="text-xs tabular-nums" style={{ color: theme.colors.text.tertiary }}>
          {t('coach.personaPicker.custom.voiceCount', {
            count: formatInteger(draft.voice.length),
            max: formatInteger(CUSTOM_PERSONA_VOICE_MAX),
          })}
        </Text>
      </View>

      <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
        {t('coach.personaPicker.custom.hint')}
      </Text>

      {error ? (
        <Text className="text-sm" style={{ color: theme.colors.status.error }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
