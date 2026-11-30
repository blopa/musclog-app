import {
  gameBoyDayShareToEnvelope,
  isGameBoyDayShareJson,
  parseGameBoyDayShare,
} from '@/utils/optical/gameBoyDayShare';
import { GameBoyExportError } from '@/utils/optical/gameBoyExport';
import type { LocalizeFoundationFood } from '@/utils/optical/gameBoyFoodMapping';
import {
  type MusclogShareEnvelope,
  MusclogShareError,
  validateShareEnvelope,
} from '@/utils/share/shareEnvelope';

export function parseIncomingShareJson(
  json: string,
  localizeFood?: LocalizeFoundationFood
): MusclogShareEnvelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new MusclogShareError('malformed', 'Share payload is not valid JSON');
  }

  if (!isGameBoyDayShareJson(parsed)) {
    return validateShareEnvelope(parsed);
  }

  try {
    const compact = parseGameBoyDayShare(parsed);

    return validateShareEnvelope(gameBoyDayShareToEnvelope(compact, Date.now(), localizeFood));
  } catch (error) {
    if (error instanceof GameBoyExportError) {
      throw new MusclogShareError(
        error.code === 'unsupported-version' ? 'unsupported-kind' : 'malformed',
        error.message
      );
    }

    throw error;
  }
}
