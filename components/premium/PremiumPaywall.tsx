import {
  Bot,
  Gauge,
  HeartHandshake,
  KeyRound,
  type LucideIcon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react-native';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { IconPointList } from '@/components/IconPointList';
import { hasHostedAi, PLAN_TRAITS } from '@/constants/premiumPlans';
import { useTheme } from '@/hooks/useTheme';
import { isCloudAvailable } from '@/services/cloud/cloudAvailability';
import { MAX_PHONES } from '@/utils/cloud/apiContract';
import type { PremiumPlan } from '@/utils/premium/premiumState';

interface PremiumBenefit {
  id: string;
  icon: LucideIcon;
  titleKey: string;
  descKey: string;
  needsCloud?: boolean;
}

export const PREMIUM_BENEFITS: readonly PremiumBenefit[] = [
  {
    id: 'noSetup',
    icon: KeyRound,
    titleKey: 'premium.paywall.benefits.noSetup.title',
    descKey: 'premium.paywall.benefits.noSetup.desc',
  },
  {
    id: 'private',
    icon: ShieldCheck,
    titleKey: 'premium.paywall.benefits.private.title',
    descKey: 'premium.paywall.benefits.private.desc',
  },
  {
    id: 'allowance',
    icon: Gauge,
    titleKey: 'premium.paywall.benefits.allowance.title',
    descKey: 'premium.paywall.benefits.allowance.desc',
  },
  {
    id: 'devices',
    icon: Smartphone,
    titleKey: 'premium.paywall.benefits.devices.title',
    descKey: 'premium.paywall.benefits.devices.desc',
  },
  {
    id: 'cloud',
    icon: RefreshCw,
    titleKey: 'premium.paywall.benefits.cloud.title',
    descKey: 'premium.paywall.benefits.cloud.desc',
    needsCloud: true,
  },
  {
    id: 'openSource',
    icon: HeartHandshake,
    titleKey: 'premium.paywall.benefits.openSource.title',
    descKey: 'premium.paywall.benefits.openSource.desc',
  },
];

export const CLOUD_BENEFITS: readonly PremiumBenefit[] = [
  {
    id: 'sync',
    icon: RefreshCw,
    titleKey: 'premium.cloudPaywall.benefits.sync.title',
    descKey: 'premium.cloudPaywall.benefits.sync.desc',
  },
  {
    id: 'assistants',
    icon: Bot,
    titleKey: 'premium.cloudPaywall.benefits.assistants.title',
    descKey: 'premium.cloudPaywall.benefits.assistants.desc',
  },
  {
    id: 'private',
    icon: ShieldCheck,
    titleKey: 'premium.cloudPaywall.benefits.private.title',
    descKey: 'premium.cloudPaywall.benefits.private.desc',
  },
  {
    id: 'openSource',
    icon: HeartHandshake,
    titleKey: 'premium.cloudPaywall.benefits.openSource.title',
    descKey: 'premium.cloudPaywall.benefits.openSource.desc',
  },
];

const PLAN_BENEFITS: Record<PremiumPlan, readonly PremiumBenefit[]> = {
  iron: PREMIUM_BENEFITS,
  cloud: CLOUD_BENEFITS,
};

export const PREMIUM_COMPARISON_ROWS: readonly {
  id: string;
  labelKey: string;
  freeKey: string;
  premiumKey: string;
}[] = [
  {
    id: 'privacy',
    labelKey: 'premium.paywall.compare.privacy.label',
    freeKey: 'premium.paywall.compare.privacy.free',
    premiumKey: 'premium.paywall.compare.privacy.premium',
  },
  {
    id: 'limit',
    labelKey: 'premium.paywall.compare.limit.label',
    freeKey: 'premium.paywall.compare.limit.free',
    premiumKey: 'premium.paywall.compare.limit.premium',
  },
];

export function PremiumPaywallHero({ plan = 'iron' }: { plan?: PremiumPlan }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const ironSubhead = isCloudAvailable()
    ? 'premium.paywall.subheadWithCloud'
    : 'premium.paywall.subhead';

  return (
    <View className="gap-3">
      <Text
        accessibilityRole="header"
        className="font-bold"
        style={{
          color: theme.colors.text.primary,
          fontSize: theme.typography.fontSize['3xl'],
          lineHeight: theme.typography.fontSize['3xl'] * 1.2,
        }}
      >
        {t(PLAN_TRAITS[plan].headlineKey)}
      </Text>
      <Text
        style={{
          color: theme.colors.text.secondary,
          fontSize: theme.typography.fontSize.base,
          lineHeight: theme.typography.fontSize.base * 1.45,
        }}
      >
        {hasHostedAi(plan)
          ? t(ironSubhead)
          : t('premium.cloudPaywall.subhead', { count: MAX_PHONES })}
      </Text>
    </View>
  );
}

export function PremiumBenefitList({ plan = 'iron' }: { plan?: PremiumPlan }) {
  const { t } = useTranslation();
  const benefits = PLAN_BENEFITS[plan].filter(
    ({ needsCloud }) => !needsCloud || isCloudAvailable()
  );

  return (
    <IconPointList
      points={benefits.map(({ id, icon, titleKey, descKey }) => ({
        id,
        icon,
        title: t(titleKey),
        description: t(descKey, { count: MAX_PHONES }),
      }))}
    />
  );
}

export function PremiumComparison({ priceString }: { priceString: string | null }) {
  const theme = useTheme();
  const successInk = useSkinInk('success');
  const { t } = useTranslation();
  const rows = [
    ...PREMIUM_COMPARISON_ROWS.map(({ id, labelKey, freeKey, premiumKey }) => ({
      id,
      label: t(labelKey),
      free: t(freeKey),
      premium: t(premiumKey),
    })),
    {
      id: 'price',
      label: t('premium.paywall.compare.price.label'),
      free: t('premium.paywall.compare.price.free'),
      premium: priceString
        ? t('premium.price', { price: priceString })
        : t('premium.paywall.compare.price.premiumUnknown'),
    },
  ];

  const cell = (tier: string, text: string, highlighted: boolean) => (
    <SkinBox
      tone={highlighted ? 'success' : 'neutral'}
      nested
      className="grow basis-[130px] gap-1 rounded-control p-3"
      style={{
        backgroundColor: highlighted ? theme.colors.tint.primary10 : theme.colors.background.tint,
        borderWidth: 1,
        borderColor: highlighted ? theme.colors.accent.primary : 'transparent',
      }}
    >
      <Text
        className="font-semibold"
        style={{
          color: highlighted
            ? (successInk ?? theme.colors.accent.primary)
            : theme.colors.text.tertiary,
          fontSize: theme.typography.fontSize.xs,
        }}
      >
        {tier}
      </Text>
      <Text
        className={highlighted ? 'font-semibold' : undefined}
        style={{
          color: highlighted
            ? (successInk ?? theme.colors.text.primary)
            : theme.colors.text.secondary,
          fontSize: theme.typography.fontSize.sm,
          lineHeight: theme.typography.fontSize.sm * 1.4,
        }}
      >
        {text}
      </Text>
    </SkinBox>
  );

  return (
    <SkinBox
      className="gap-4 rounded-card p-4"
      style={{
        backgroundColor: theme.colors.background.card,
        borderWidth: 1,
        borderColor: theme.colors.border.light,
      }}
    >
      <Text
        accessibilityRole="header"
        className="font-bold"
        style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.lg }}
      >
        {t('premium.paywall.compare.title')}
      </Text>
      {rows.map(({ id, label, free, premium }) => (
        <View key={id} className="gap-2">
          <Text
            className="font-semibold"
            style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.sm }}
          >
            {label}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {cell(t('premium.paywall.compare.free'), free, false)}
            {cell(t('premium.paywall.compare.premium'), premium, true)}
          </View>
        </View>
      ))}
    </SkinBox>
  );
}
