import { CloudUpload, Eye, Smartphone, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { IconPointList } from '@/components/IconPointList';
import { useTheme } from '@/hooks/useTheme';
import { MAX_PHONES, RETENTION_DAYS } from '@/utils/cloud/apiContract';

const LINE_HEIGHT = 1.45;

export function CloudIntro({ hasCloudPlan }: { hasCloudPlan: boolean }) {
  const { t } = useTranslation();
  const { typography } = useTheme();
  const points = [
    {
      id: 'uploaded',
      icon: CloudUpload,
      title: t('cloud.intro.uploaded.title'),
      description: t('cloud.intro.uploaded.description'),
    },
    {
      id: 'stays',
      icon: Smartphone,
      title: t('cloud.intro.stays.title'),
      description: t('cloud.intro.stays.description'),
    },
    {
      id: 'readable',
      icon: Eye,
      title: t('cloud.intro.readable.title'),
      description: t('cloud.intro.readable.description'),
    },
    {
      id: 'ending',
      icon: Trash2,
      title: t('cloud.intro.ending.title'),
      description: t('cloud.intro.ending.description', { count: RETENTION_DAYS }),
    },
  ];

  return (
    <View className="gap-8">
      <View className="gap-3">
        <Text accessibilityRole="header" className="text-3xl font-bold text-text-primary">
          {t('cloud.intro.headline')}
        </Text>
        <Text
          className="text-base text-text-secondary"
          style={{ lineHeight: typography.fontSize.base * LINE_HEIGHT }}
        >
          {t('cloud.intro.body', { count: MAX_PHONES })}
        </Text>
      </View>
      <IconPointList points={points} />
      <Text className="text-sm text-text-secondary">
        {t(hasCloudPlan ? 'cloud.intro.planNote' : 'cloud.intro.ironNote')}
      </Text>
    </View>
  );
}
