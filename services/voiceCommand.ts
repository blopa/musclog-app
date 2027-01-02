import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import { AiService } from '@/services/AiService';
import { routeVoiceSentence } from '@/services/voiceRouter';
import { AiCancelledError, rethrowUserFacingAiError } from '@/utils/aiErrors';
import { reportAiEvent } from '@/utils/aiTelemetry';
import {
  AiCreditsError,
  type CoachAIConfig,
  GatewayRateLimitError,
  isAiCreditsError,
  reportAiError,
  requestNativeToolCall,
  requestStructured,
} from '@/utils/coachAI';
import { prepareChatText, sanitizeUserInput } from '@/utils/promptSanitizer';
import { providerPolicyFor } from '@/utils/providerPolicy';
import {
  buildNativeVoiceTools,
  nativeVoiceMessages,
  nativeVoiceReply,
} from '@/utils/voiceCommand/nativeTools';
import { parseChosenCommand, parseVoiceCommands } from '@/utils/voiceCommand/parse';
import { getVoiceCommandSystemPrompt } from '@/utils/voiceCommand/prompt';
import { routeFromEmbedding, type VoiceRoute } from '@/utils/voiceCommand/router';
import { buildVoiceCommandSchema } from '@/utils/voiceCommand/schema';
import { hasVoiceToolSlots, resolveVoiceCommand } from '@/utils/voiceCommand/tools';
import {
  activeVoiceTools,
  canOfferVoiceTool,
  parseVoiceToolSelection,
} from '@/utils/voiceCommand/toolSelection';
import type {
  VoiceAction,
  VoiceActionTool,
  VoiceCommand,
  VoiceRejection,
} from '@/utils/voiceCommand/types';

export type VoiceCommandOutcome =
  | { kind: 'action'; action: VoiceAction; offered: VoiceActionTool[] }
  | { kind: 'rejected'; reason: VoiceRejection; offered: VoiceActionTool[] }
  | { kind: 'unavailable' };

const OPERATION = 'voiceCommand';

async function requestCommands(
  config: CoachAIConfig,
  transcript: string,
  offered: VoiceActionTool[],
  chosen?: VoiceActionTool
): Promise<VoiceCommand[] | null> {
  const read = (raw: unknown) =>
    chosen ? [parseChosenCommand(raw, chosen)] : parseVoiceCommands(raw, offered);

  const { nativeToolCalls, nativeVoiceModel } = providerPolicyFor(config);
  if (nativeToolCalls) {
    const reply = await requestNativeToolCall(config, {
      operation: OPERATION,
      messages: [
        ...nativeVoiceMessages(offered, chosen, nativeVoiceModel),
        { role: 'user', content: prepareChatText(transcript) },
      ],
      tools: buildNativeVoiceTools(offered, chosen, nativeVoiceModel),
      redactDump: true,
    });

    return read(nativeVoiceReply(reply));
  }

  const result = await requestStructured(config, {
    operation: OPERATION,
    schemaName: 'voice_command',
    systemPrompt: getVoiceCommandSystemPrompt(offered, chosen),
    history: [],
    userMessage: sanitizeUserInput(transcript),
    buildSchema: (dialect) => buildVoiceCommandSchema(dialect, offered, chosen),
    task: 'extraction',
    redactDump: true,
  });

  if (result.kind === 'ok') {
    return read(result.value);
  }

  return chosen ? read(null) : null;
}

export async function interpretVoiceCommand(
  transcript: string,
  {
    signal,
    now = new Date(),
    tool,
    hasCamera = true,
    excludeTools,
    embedding,
  }: {
    signal?: AbortSignal;
    now?: Date;
    tool?: VoiceActionTool;
    hasCamera?: boolean;
    excludeTools?: readonly VoiceActionTool[];
    embedding?: readonly number[] | null;
  } = {}
): Promise<VoiceCommandOutcome> {
  const config = await AiService.getAiConfig();
  if (!config) {
    return { kind: 'unavailable' };
  }

  try {
    const [stored, units] = await Promise.all([
      SettingsService.get(SETTINGS.voiceCommandTools),
      SettingsService.get(SETTINGS.units),
    ]);
    const { maxVoiceTools, nativeToolCalls, routesVoiceWithRouter } = providerPolicyFor(config);
    const excluded = excludeTools?.length ? new Set<VoiceActionTool>(excludeTools) : null;
    const available = (name: VoiceActionTool) =>
      canOfferVoiceTool(name, { hasCamera, nativeModel: Boolean(nativeToolCalls) }) &&
      !excluded?.has(name);
    const selection = parseVoiceToolSelection(stored);
    const userOffered = activeVoiceTools(selection, undefined, available);
    let route: VoiceRoute | null = null;
    if (routesVoiceWithRouter && !tool) {
      if (embedding !== undefined) {
        route = embedding ? routeFromEmbedding(embedding) : null;
      } else {
        route = await routeVoiceSentence(transcript);
      }
    }

    if (signal?.aborted) {
      throw new AiCancelledError();
    }

    const offered =
      routesVoiceWithRouter && (route || tool)
        ? userOffered
        : activeVoiceTools(selection, maxVoiceTools, available);
    if (tool && !available(tool)) {
      return { kind: 'rejected', reason: 'cantDetermine', offered };
    }

    if (route?.label === 'none') {
      return { kind: 'rejected', reason: 'noAction', offered };
    }

    if (route && !offered.some((name) => name === route.label)) {
      return { kind: 'rejected', reason: 'cantDetermine', offered };
    }

    const decided = tool ?? route?.label;
    const usable = tool && !offered.includes(tool) ? [...offered, tool] : offered;
    const commands =
      decided && !hasVoiceToolSlots(decided)
        ? [parseChosenCommand(null, decided)]
        : await requestCommands({ ...config, signal }, transcript, usable, decided);
    if (!commands) {
      reportAiEvent('voice-command-unusable', { provider: config.provider, operation: OPERATION });

      return { kind: 'rejected', reason: 'unreadable', offered };
    }

    const [command] = commands;
    if (!command) {
      return { kind: 'rejected', reason: 'cantDetermine', offered };
    }

    const resolution = resolveVoiceCommand(command, {
      now,
      transcript,
      weightUnit: units === 'imperial' ? 'lb' : 'kg',
      units,
      chosen: Boolean(tool),
    });

    return resolution.ok
      ? { kind: 'action', action: resolution.action, offered }
      : { kind: 'rejected', reason: resolution.reason, offered };
  } catch (error) {
    rethrowUserFacingAiError(error);
    reportAiError(error, 'voiceCommand.interpret');

    if (isAiCreditsError(error)) {
      throw config.provider === 'gateway'
        ? new GatewayRateLimitError(i18n.t('errors.gatewayDailyLimitError'))
        : new AiCreditsError(i18n.t('errors.aiCreditsError'));
    }

    throw error;
  }
}
