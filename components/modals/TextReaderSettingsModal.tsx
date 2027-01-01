import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { useTheme } from '@/hooks/useTheme';
import { localTextReaderStore } from '@/services/localModels/modelStore';
import { isTextReaderRequired } from '@/services/textReader';

const NO_PROJECTOR = { withProjector: false };
const DESCRIPTION_KEY = isTextReaderRequired
  ? 'textReader.settings.description'
  : 'textReader.settings.upgradeDescription';

type TextReaderSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function TextReaderSettingsModal({ visible, onClose }: TextReaderSettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <FullScreenModal visible={visible} onClose={onClose} title={t('textReader.settings.title')}>
      <View className="gap-4 px-4 py-6">
        <Text
          style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
        >
          {t(DESCRIPTION_KEY)}
        </Text>
        <LocalModelCard
          store={localTextReaderStore}
          variant="reader"
          selection={NO_PROJECTOR}
          allowDelete
        />
      </View>
    </FullScreenModal>
  );
}
