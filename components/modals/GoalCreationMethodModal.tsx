import { Calculator, ListChecks, PenLine } from 'lucide-react-native';
import { OptionCard } from 'platework/src/components/OptionCard';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { FullScreenModal } from './FullScreenModal';

type GoalCreationMethodModalProps = {
  visible: boolean;
  onClose: () => void;
  onSelectManual: () => void;
  onSelectGuided: () => void;
  onSelectAutoCalculate: () => void;
  needsBodyData?: boolean;
};

export function GoalCreationMethodModal({
  visible,
  onClose,
  onSelectManual,
  onSelectGuided,
  onSelectAutoCalculate,
  needsBodyData = false,
}: GoalCreationMethodModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('goalsManagement.goalCreationMethod.title')}
    >
      <View style={{ padding: 16, gap: 12 }}>
        <Text
          style={{
            fontSize: theme.typography.fontSize.sm,
            color: theme.colors.text.secondary,
            marginBottom: 8,
          }}
        >
          {needsBodyData
            ? t('goalsManagement.goalCreationMethod.needsBodyData')
            : t('goalsManagement.goalCreationMethod.subtitle')}
        </Text>

        {needsBodyData ? null : (
          <>
            <OptionCard
              icon={<ListChecks size={theme.iconSize.md} color={theme.colors.accent.primary} />}
              title={t('goalsManagement.goalCreationMethod.guidedTitle')}
              description={t('goalsManagement.goalCreationMethod.guidedDescription')}
              onPress={onSelectGuided}
              isRecommended={true}
            />

            <OptionCard
              icon={<Calculator size={theme.iconSize.md} color={theme.colors.text.secondary} />}
              title={t('goalsManagement.goalCreationMethod.autoCalculateTitle')}
              description={t('goalsManagement.goalCreationMethod.autoCalculateDescription')}
              onPress={onSelectAutoCalculate}
              index={1}
            />
          </>
        )}

        <OptionCard
          icon={<PenLine size={theme.iconSize.md} color={theme.colors.text.secondary} />}
          title={t('goalsManagement.goalCreationMethod.manualTitle')}
          description={t('goalsManagement.goalCreationMethod.manualDescription')}
          onPress={onSelectManual}
          index={2}
        />
      </View>
    </FullScreenModal>
  );
}
