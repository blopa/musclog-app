import { TextButton } from 'platework/src/components/TextButton';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { AI_GATEWAY_LINKS } from '@/constants/aiGatewayLinks';
import { hasHostedAi, PLAN_TRAITS } from '@/constants/premiumPlans';
import { useTheme } from '@/hooks/useTheme';
import { PREMIUM_PRIVACY_PATH, PREMIUM_TERMS_PATH } from '@/utils/premium/premiumLinks';
import type { PremiumPlan } from '@/utils/premium/premiumState';
import { websitePageUrl } from '@/utils/websiteUrl';

function openUrl(url: string) {
  Linking.openURL(url).catch(() => undefined);
}

export function PremiumLegal({ plan }: { plan: PremiumPlan }) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const small = { color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm };

  return (
    <View className="gap-2">
      <Text style={small}>
        {t('premium.renewalDisclosure', { plan: t(PLAN_TRAITS[plan].nameKey) })}
      </Text>
      <Text style={small}>{t(PLAN_TRAITS[plan].devicesNoteKey)}</Text>
      <Text style={small}>{t('premium.platformsNote')}</Text>
      <View className="flex-row flex-wrap gap-4">
        <TextButton
          label={t('premium.terms')}
          onPress={() => openUrl(websitePageUrl(PREMIUM_TERMS_PATH, locale))}
        />
        <TextButton
          label={t('premium.privacy')}
          onPress={() => openUrl(websitePageUrl(PREMIUM_PRIVACY_PATH, locale))}
        />
      </View>
      {hasHostedAi(plan) ? (
        <>
          <Text style={small}>{t('common.aiGateways.intro')}</Text>
          <View className="flex-row flex-wrap gap-4">
            {AI_GATEWAY_LINKS.map((link) => (
              <TextButton
                key={link.id}
                label={t(link.labelKey)}
                onPress={() => openUrl(link.url)}
              />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}
