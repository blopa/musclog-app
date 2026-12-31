import { ListGroup } from 'platework/src/components/ListGroup';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { CloudActionRow } from '@/components/cloud/CloudActionRow';
import { useCloudDates } from '@/hooks/useCloudDates';
import type { CloudPhone } from '@/utils/cloud/apiContract';

type ChooseReplacedPhoneProps = {
  phones: CloudPhone[];
  onReplace: (phoneId: string) => void;
};

export function ChooseReplacedPhone({ phones, onReplace }: ChooseReplacedPhoneProps) {
  const { t } = useTranslation();
  const { formatUtcDay } = useCloudDates();

  return (
    <View className="gap-6">
      <View className="gap-2">
        <Text accessibilityRole="header" className="text-2xl font-bold text-text-primary">
          {t('cloud.choosePhone.title', { count: phones.length })}
        </Text>
        <Text className="text-base text-text-secondary">{t('cloud.choosePhone.body')}</Text>
      </View>
      <ListGroup>
        {phones.map(({ id, label, last_seen_day }) => (
          <CloudActionRow
            key={id}
            title={label}
            subtitle={t('cloud.phones.lastSeen', { date: formatUtcDay(last_seen_day) })}
            action={{
              label: t('cloud.choosePhone.replace'),
              accessibilityLabel: t('cloud.choosePhone.replaceLabel', { phone: label }),
              onPress: () => onReplace(id),
            }}
          />
        ))}
      </ListGroup>
    </View>
  );
}
