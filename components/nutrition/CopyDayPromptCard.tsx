import { CalendarPlus } from 'lucide-react-native';
import { ListRow } from 'platework/src/components/ListRow';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/hooks/useTheme';

type CopyDayPromptCardProps = {
  onPress: () => void;
};

export function CopyDayPromptCard({ onPress }: CopyDayPromptCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <ListRow
      variant="card"
      icon={CalendarPlus}
      iconColor={theme.colors.status.info}
      stickerTone="cyan"
      stickerTilt={-3}
      title={t('food.actions.copyDayFromHistory')}
      subtitle={t('food.actions.copyDayPromptDescription')}
      onPress={onPress}
    />
  );
}
