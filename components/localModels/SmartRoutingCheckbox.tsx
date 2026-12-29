import { CheckRadioBox } from 'platework/src/components/CheckRadioBox';
import { useTranslation } from 'react-i18next';

import type { SmartRoutingAddOn } from '@/components/localModels/useSmartRoutingAddOn';
import { useStorageSizeFormatter } from '@/hooks/useStorageSizeFormatter';

export function SmartRoutingCheckbox({ addOn }: { addOn: SmartRoutingAddOn }) {
  const { t } = useTranslation();
  const formatSize = useStorageSizeFormatter();

  if (!addOn.offered) {
    return null;
  }

  return (
    <CheckRadioBox
      label={t('onDeviceAi.routerModel.addOn.label')}
      description={t('onDeviceAi.routerModel.addOn.hint', { size: formatSize(addOn.totalBytes) })}
      value={addOn.checked}
      onValueChange={addOn.setChecked}
    />
  );
}
