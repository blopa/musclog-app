import { useTranslation } from 'react-i18next';

import { CalculationSourcesSheet } from '@/components/health/CalculationSourcesSheet';
import { TextButton } from '@/components/theme/TextButton';
import { useHostModalVisible } from '@/context/HostModalVisibleContext';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';

export function CalculationSourcesLink({ align = 'start' }: { align?: 'start' | 'center' }) {
  const { t } = useTranslation();
  const hostVisible = useHostModalVisible();
  const [open, setOpen] = useSubModalVisibility(hostVisible ?? true);

  return (
    <>
      <TextButton
        label={t('common.sources.link')}
        align={align}
        onPress={() => setOpen(true)}
        testID="calculation-sources-link"
      />
      {open ? <CalculationSourcesSheet visible onClose={() => setOpen(false)} /> : null}
    </>
  );
}
