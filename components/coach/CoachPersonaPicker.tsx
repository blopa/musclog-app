import { Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, type ImageSourcePropType, Text, View } from 'react-native';

import { CustomCoachPersonaModal } from '@/components/modals/CustomCoachPersonaModal';
import { PlatedChoiceRow } from '@/components/skin/PlatedOptionRow';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import {
  COACH_PERSONA_IDS,
  COACH_PRESETS,
  type CoachPersonaId,
  isCustomPersonaComplete,
} from '@/constants/coachPersonas';
import { useCoachPersonaPicker } from '@/hooks/useCoachPersonaPicker';
import { useTheme } from '@/hooks/useTheme';
import { coachAvatarSource } from '@/utils/coachPersonaAvatar';
import { isPlated } from '@/utils/skin';

const AVATAR_PX = 36;

function Avatar({ source }: { source: ImageSourcePropType }) {
  return (
    <Image
      source={source}
      style={{ width: AVATAR_PX, height: AVATAR_PX, borderRadius: AVATAR_PX / 2 }}
      resizeMode="cover"
    />
  );
}

export function CoachPersonaPicker() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { persona, selectPersona } = useCoachPersonaPicker();
  const [isEditorVisible, setIsEditorVisible] = useState(false);

  const customComplete = isCustomPersonaComplete(persona.custom);

  const handlePress = (id: CoachPersonaId) => {
    if (id === 'custom' && !customComplete) {
      setIsEditorVisible(true);
      return;
    }

    void selectPersona(id);
  };

  const titleFor = (id: CoachPersonaId) => {
    if (id !== 'custom') {
      return t(COACH_PRESETS[id].nameKey);
    }

    return customComplete ? persona.custom.name : t('coach.personas.custom.name');
  };

  const subtitleFor = (id: CoachPersonaId) =>
    id === 'custom' ? t('coach.personas.custom.description') : t(COACH_PRESETS[id].descriptionKey);

  const rows = COACH_PERSONA_IDS.map((id) => ({
    id,
    title: titleFor(id),
    subtitle: subtitleFor(id),
    leading: <Avatar source={coachAvatarSource(id, persona.custom.avatar)} />,
    selected: persona.selectedId === id,
    disabled: !persona.canChoose,
    onPress: () => handlePress(id),
    testID: `coach-persona-${id}`,
  }));

  const editRow = (variant: 'card' | 'grouped') => (
    <ListRow
      variant={variant}
      title={t('coach.personaPicker.editCustom')}
      icon={Pencil}
      disabled={!persona.canChoose}
      onPress={() => setIsEditorVisible(true)}
      testID="coach-persona-edit-custom"
    />
  );

  return (
    <View className="gap-3">
      {isPlated(theme.skin) ? (
        <>
          {rows.map(({ id, ...row }, index) => (
            <PlatedChoiceRow key={id} index={index} {...row} />
          ))}
          {editRow('card')}
        </>
      ) : (
        <ListGroup>
          {rows.map(({ id, ...row }) => (
            <ListRow key={id} variant="grouped" {...row} />
          ))}
          {editRow('grouped')}
        </ListGroup>
      )}

      {!persona.canChoose ? (
        <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
          {t('coach.personaPicker.onDeviceNote')}
        </Text>
      ) : null}

      <CustomCoachPersonaModal
        visible={isEditorVisible}
        onClose={() => setIsEditorVisible(false)}
      />
    </View>
  );
}
