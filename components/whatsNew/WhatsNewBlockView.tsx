import { Button } from 'platework/src/components/Button';
import { ListRow } from 'platework/src/components/ListRow';
import { OptionsSelector } from 'platework/src/components/OptionsSelector';
import { TextButton } from 'platework/src/components/TextButton';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { FoodQuickActions } from '@/components/nutrition/FoodQuickActions';
import { WeekdayChoiceChips } from '@/components/WeekdayChoiceChips';
import { DEFAULT_FOOD_QUICK_ACTIONS } from '@/constants/settings';
import { useSpeechAvailability } from '@/hooks/useSpeechAvailability';
import { useTheme } from '@/hooks/useTheme';
import type { useThemePreview } from '@/hooks/useThemePreview';
import type { useWhatsNewChoiceValues } from '@/hooks/useWhatsNewChoiceValues';
import { speechCanBeSetUp } from '@/utils/speechAvailability';
import type { WhatsNewAction } from '@/utils/whatsNew/catalog';
import type { WhatsNewBlock } from '@/utils/whatsNew/schema';

import { WhatsNewHero } from './WhatsNewHero';
import { whatsNewIcons } from './whatsNewIcons';
import { WhatsNewPhrases } from './WhatsNewPhrases';
import { WhatsNewPicture } from './WhatsNewPicture';
import { WhatsNewSteps } from './WhatsNewSteps';
import { WhatsNewText } from './WhatsNewText';
import { WhatsNewThemePreview } from './WhatsNewThemePreview';

type Props = {
  block: WhatsNewBlock;
  choices: ReturnType<typeof useWhatsNewChoiceValues>;
  onAction: (action: WhatsNewAction) => void;
  themePreview: ReturnType<typeof useThemePreview>;
  disabled?: boolean;
};

export function WhatsNewBlockView({ block, choices, onAction, themePreview, disabled }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const cramped = useIsCramped();
  const speechAvailability = useSpeechAvailability();
  const description =
    'descriptionKey' in block && block.descriptionKey ? t(block.descriptionKey) : undefined;
  switch (block.type) {
    case 'info': {
      const Icon = block.icon ? whatsNewIcons[block.icon] : null;
      return (
        <View className="gap-4">
          <WhatsNewPicture icon={Icon} pose={block.pose} />
          <WhatsNewText
            accessibilityRole="header"
            size={24}
            minSize={20}
            className="text-2xl font-bold text-text-primary"
          >
            {t(block.titleKey)}
          </WhatsNewText>
          {description ? (
            <WhatsNewText size={18} minSize={16} className="text-lg leading-7 text-text-secondary">
              {description}
            </WhatsNewText>
          ) : null}
          {block.preview === 'foodQuickActions' ? (
            <FoodQuickActions preview selectedActions={DEFAULT_FOOD_QUICK_ACTIONS} />
          ) : null}
        </View>
      );
    }

    case 'theme':
      return <WhatsNewThemePreview block={block} themePreview={themePreview} disabled={disabled} />;
    case 'hero':
      return <WhatsNewHero copy={block} />;
    case 'choice':
      if (block.setting === 'navCenterAction' && !speechCanBeSetUp(speechAvailability)) {
        return null;
      }

      return (
        <ChoiceBlock
          block={block}
          choices={choices}
          description={description}
          disabled={disabled}
        />
      );
    case 'featureList':
      return (
        <View className="gap-3">
          {block.titleKey ? (
            <WhatsNewText
              accessibilityRole="header"
              size={20}
              minSize={18}
              className="text-xl font-semibold text-text-primary"
            >
              {t(block.titleKey)}
            </WhatsNewText>
          ) : null}
          {block.items.map((item) => {
            const Icon = whatsNewIcons[item.icon];
            return item.action ? (
              <ListRow
                key={item.id}
                title={t(item.labelKey)}
                subtitle={item.descriptionKey ? t(item.descriptionKey) : undefined}
                icon={cramped ? undefined : Icon}
                disabled={disabled}
                onPress={() => onAction(item.action!)}
              />
            ) : (
              <View key={item.id} className="flex-row items-center gap-3 px-4 py-2">
                {cramped ? null : (
                  <Icon size={theme.iconSize.md} color={theme.colors.accent.primary} />
                )}
                <View className="min-w-0 flex-1 gap-1">
                  <WhatsNewText
                    size={16}
                    minSize={14}
                    className="text-base font-semibold text-text-primary"
                  >
                    {t(item.labelKey)}
                  </WhatsNewText>
                  {item.descriptionKey ? (
                    <WhatsNewText size={14} minSize={12} className="text-sm text-text-secondary">
                      {t(item.descriptionKey)}
                    </WhatsNewText>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      );
    case 'phrases':
      return <WhatsNewPhrases block={block} />;
    case 'steps':
      return <WhatsNewSteps block={block} />;
    case 'action':
      return (
        <View className="gap-2">
          <Button
            variant={block.primary ? 'accent' : 'outline'}
            width={block.primary ? 'full' : undefined}
            label={t(block.labelKey)}
            icon={block.icon ? whatsNewIcons[block.icon] : undefined}
            disabled={disabled}
            onPress={() => onAction(block.action)}
          />
          {description ? <Text className="text-sm text-text-secondary">{description}</Text> : null}
        </View>
      );
    default: {
      const exhaustive: never = block;
      return exhaustive;
    }
  }
}

type ChoiceBlockProps = {
  block: Extract<WhatsNewBlock, { type: 'choice' }>;
  choices: Props['choices'];
  description: string | undefined;
  disabled?: boolean;
};

function ChoiceBlock({ block, choices, description, disabled }: ChoiceBlockProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const value = choices.values[block.setting];
  const unavailable = disabled || !!choices.saving[block.setting];
  const failed = choices.errors[block.setting];
  const heading = (
    <Text accessibilityRole="header" className="text-base font-semibold text-text-primary">
      {t(block.titleKey)}
    </Text>
  );
  const note = description ? (
    <Text className="text-sm text-text-secondary">{description}</Text>
  ) : null;

  if (value === undefined) {
    return (
      <View className="gap-2">
        {heading}
        {failed ? (
          <>
            <Text accessibilityRole="alert" className="text-sm text-text-secondary">
              {t('whatsNew.loadFailed')}
            </Text>
            <TextButton label={t('whatsNew.retry')} onPress={choices.refresh} />
          </>
        ) : (
          <ActivityIndicator color={theme.colors.accent.primary} />
        )}
      </View>
    );
  }

  let control: ReactNode;
  if (block.options) {
    control = (
      <>
        {note}
        <OptionsSelector
          title={t(block.titleKey)}
          selectedId={String(value)}
          disabled={unavailable}
          onSelect={(next) => void choices.write(block.setting, next)}
          options={block.options.map((option) => ({
            id: option.value,
            label: t(option.labelKey),
            description: option.descriptionKey ? t(option.descriptionKey) : '',
            icon: whatsNewIcons[option.icon ?? 'settings'],
            iconColor: theme.colors.accent.primary,
            iconBgColor: theme.colors.tint.primary20,
          }))}
        />
      </>
    );
  } else if (typeof value === 'boolean') {
    control = (
      <ToggleInput
        items={[
          {
            key: block.setting,
            label: t(block.titleKey),
            subtitle: description,
            value,
            disabled: unavailable,
            onValueChange: (next) => void choices.write(block.setting, next),
          },
        ]}
      />
    );
  } else {
    control = (
      <>
        {heading}
        {note}
        <WeekdayChoiceChips
          value={Number(value)}
          disabled={unavailable}
          onChange={(next) => void choices.write(block.setting, next)}
        />
      </>
    );
  }

  return (
    <View className="gap-3">
      {control}
      {failed ? (
        <Text accessibilityRole="alert" className="text-sm text-status-error">
          {t('whatsNew.saveFailed')}
        </Text>
      ) : null}
    </View>
  );
}
