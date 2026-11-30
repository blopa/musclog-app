import { type EatingPhase } from '@/database/models';

export type EatingPhaseUI = 'cutting' | 'maintenance' | 'bulking' | 'lean-bulk';

export function convertEatingPhaseToUI(dbPhase: EatingPhase | string): EatingPhaseUI {
  switch (dbPhase) {
    case 'cut':
      return 'cutting';
    case 'maintain':
      return 'maintenance';
    case 'bulk':
      return 'bulking';
    default:
      return 'maintenance';
  }
}

export function convertEatingPhaseToDB(uiPhase: EatingPhaseUI): EatingPhase {
  switch (uiPhase) {
    case 'cutting':
      return 'cut';
    case 'maintenance':
      return 'maintain';
    case 'bulking':
    case 'lean-bulk':
      return 'bulk';
    default:
      return 'maintain';
  }
}
