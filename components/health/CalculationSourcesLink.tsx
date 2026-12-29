import { TextButton } from 'platework/src/components/TextButton';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CalculationSourcesSheet } from '@/components/health/CalculationSourcesSheet';

export function CalculationSourcesLink({ align = 'start' }: { align?: 'start' | 'center' }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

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
