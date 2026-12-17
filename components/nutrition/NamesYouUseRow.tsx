import { useTranslation } from 'react-i18next';

import { ListRow } from '@/components/theme/ListRow';

type NamesYouUseRowProps = {
  count: number | null;
  onEdit: () => void;
};

export function NamesYouUseRow({ count, onEdit }: NamesYouUseRowProps) {
  const { t } = useTranslation();

  return (
    <ListRow
      variant="card"
      title={t('food.namesYouUse.title')}
      subtitle={count === null ? undefined : t('food.namesYouUse.rowCount', { count })}
      onPress={onEdit}
      testID="names-you-use-row"
    />
  );
}
