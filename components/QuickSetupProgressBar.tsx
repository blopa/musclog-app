import { StepProgressBar } from 'platework/src/components/StepProgressBar';
import { useTranslation } from 'react-i18next';

type Props = {
  current: number;
  total: number;
};

export function QuickSetupProgressBar({ current, total }: Props) {
  const { t } = useTranslation();

  return (
    <StepProgressBar
      current={current}
      total={total}
      accessibilityLabel={t('goalsManagement.goalWizard.step', { current, total })}
    />
  );
}
