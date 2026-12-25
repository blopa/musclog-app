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
