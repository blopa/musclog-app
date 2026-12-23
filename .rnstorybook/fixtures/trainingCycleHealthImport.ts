import { action } from 'storybook/actions';

import type { DatedHealthObservation } from '@/utils/cycle/healthObservations';

export const CycleHealthImportService = {
  import: async (input: DatedHealthObservation[]) => {
    action('Import synthetic health observations')(input);
    return input.length;
  },
};
