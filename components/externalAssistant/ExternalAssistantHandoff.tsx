import { ClipboardPaste, Copy, FileUp, Share2 } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { getButtonMetrics } from 'platework/src/components/buttonMetrics';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { useOptionColumns } from 'platework/src/hooks/useOptionColumns';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type {
  ExternalHandoffCopy,
  useExternalAssistantImport,
} from '@/hooks/useExternalAssistantImport';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';

const DISPLAY_GLYPH_RATIO = 0.66;

type ExternalAssistantHandoffProps = {
  copy: ExternalHandoffCopy;
  handoff: ReturnType<typeof useExternalAssistantImport>;
  leaveExtra?: ReactNode;
  children?: ReactNode;
};

export function ExternalAssistantHandoff({
  copy,
  handoff,
  leaveExtra,
  children,
}: ExternalAssistantHandoffProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { fontSize } = theme.typography;
  const button = getButtonMetrics(theme).sm;
  const buttonRowGap = theme.spacing.gap.md;
  const { columns, onGridLayout } = useOptionColumns([t(copy.copy), t(copy.share)], {
    fontSize: button.fontSize,
    chrome: 2 * (button.paddingHorizontal + button.iconSize + button.gap) + button.gap,
    gap: buttonRowGap,
    glyphWidthRatio: DISPLAY_GLYPH_RATIO,
  });
  const buttonWidth = columns === 2 ? 'flex-1' : 'full';

  return (
    <View className="gap-6 px-4 pb-12 pt-4">
      <View className="gap-2">
        <Text style={{ color: theme.colors.text.secondary, fontSize: fontSize.base }}>
          {t(copy.intro)}
        </Text>
        {copy.steps.map((key, index) => (
          <Text key={key} style={{ color: theme.colors.text.primary, fontSize: fontSize.base }}>
            {`${formatInteger(index + 1)}. ${t(key)}`}
          </Text>
        ))}
      </View>

      {handoff.linkError ? (
        <Text style={{ color: theme.colors.status.error, fontSize: fontSize.sm }}>
          {handoff.linkError}
        </Text>
      ) : null}

      <View className="gap-3">
        <SectionLabel>{t(copy.leaveSection)}</SectionLabel>
        <Button
          label={t(copy.openChatgpt)}
          variant="accent"
          width="full"
          onPress={() => handoff.open('chatgpt')}
        />
        <Button
          label={t(copy.openClaude)}
          variant="accent"
          width="full"
          onPress={() => handoff.open('claude')}
        />
        <View
          onLayout={onGridLayout}
          className={columns === 2 ? 'flex-row' : 'flex-col'}
          style={{ gap: buttonRowGap }}
        >
          <Button
            label={t(copy.copy)}
            icon={Copy}
            variant="outline"
            size="sm"
            width={buttonWidth}
            onPress={handoff.copyOnly}
          />
          <Button
            label={t(copy.share)}
            icon={Share2}
            variant="outline"
            size="sm"
            width={buttonWidth}
            onPress={handoff.share}
          />
        </View>
        {handoff.fallbackNotice ? (
          <Text style={{ color: theme.colors.status.error, fontSize: fontSize.sm }}>
            {t(copy.fallback)}
          </Text>
        ) : null}
        <Text style={{ color: theme.colors.text.tertiary, fontSize: fontSize.sm }}>
          {t(copy.privacy)}
        </Text>
        {leaveExtra}
      </View>

      <View className="gap-3">
        <SectionLabel>{t(copy.backSection)}</SectionLabel>
        <Button
          label={t(copy.importFile)}
          icon={FileUp}
          variant="accent"
          width="full"
          onPress={handoff.importFile}
        />
        {handoff.fileError ? (
          <Text style={{ color: theme.colors.status.error, fontSize: fontSize.sm }}>
            {handoff.fileError}
          </Text>
        ) : null}
        <Button
          label={t(copy.pasteJson)}
          icon={ClipboardPaste}
          variant="outline"
          width="full"
          onPress={handoff.openPaste}
        />
        <Text style={{ color: theme.colors.text.tertiary, fontSize: fontSize.sm }}>
          {t(copy.noFile)}
        </Text>
      </View>

      {children}
    </View>
  );
}
