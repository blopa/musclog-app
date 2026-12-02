import type { VoiceConfirmAction } from '@/utils/voiceCommand/types';

export const CONFIRM_TITLE_KEYS: Record<VoiceConfirmAction['kind'], string> = {
  logWeight: 'voiceInput.command.weight.title',
  logBodyFat: 'voiceInput.command.bodyFat.title',
  logMeasurement: 'voiceInput.command.measurement.title',
};
