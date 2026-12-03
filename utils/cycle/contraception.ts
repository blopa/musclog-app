import type { ContraceptionMethod, CycleContextDto, CycleLifeStage } from './types';
import { CONTRACEPTION_METHOD_KEYS } from './types';

export interface ContraceptionTraits {
  hormonal: 'yes' | 'no' | 'unknown';
  ovulationSuppressed: 'usually' | 'sometimes' | 'no';
}

export const CONTRACEPTION_TRAITS: Record<ContraceptionMethod, ContraceptionTraits> = {
  none: { hormonal: 'no', ovulationSuppressed: 'no' },
  combined_pill: { hormonal: 'yes', ovulationSuppressed: 'usually' },
  progestin_pill: { hormonal: 'yes', ovulationSuppressed: 'sometimes' },
  pill_unspecified: { hormonal: 'yes', ovulationSuppressed: 'usually' },
  hormonal_iud: { hormonal: 'yes', ovulationSuppressed: 'sometimes' },
  copper_iud: { hormonal: 'no', ovulationSuppressed: 'no' },
  iud_unspecified: { hormonal: 'unknown', ovulationSuppressed: 'sometimes' },
  implant: { hormonal: 'yes', ovulationSuppressed: 'usually' },
  patch: { hormonal: 'yes', ovulationSuppressed: 'usually' },
  ring: { hormonal: 'yes', ovulationSuppressed: 'usually' },
  injection: { hormonal: 'yes', ovulationSuppressed: 'usually' },
  other: { hormonal: 'unknown', ovulationSuppressed: 'sometimes' },
};

export const CONTRACEPTION_METHODS = CONTRACEPTION_METHOD_KEYS;

export const DEFAULT_CONTEXT: Pick<CycleContextDto, 'lifeStage' | 'contraception'> = {
  lifeStage: 'regular',
  contraception: 'none',
};

export type SuppressionReason =
  'hormonal' | 'postpartum' | 'no_bleeding' | 'pregnancy' | 'pregnancy_loss' | 'menopause';

export interface ContextGuidance {
  suppressedReason: SuppressionReason | null;
  fertilityMeaningful: boolean;
  predictionsCaveated: boolean;
  variabilityIsExpected: boolean;
  hidePeriodActions: boolean;
  excludesCycles: 'hormonal_context' | 'postpartum_context' | 'life_context' | null;
}

export function contextAt(contexts: CycleContextDto[], day: number): CycleContextDto | null {
  return contexts.reduce<CycleContextDto | null>(
    (acc, c) =>
      c.effectiveFrom <= day && (!acc || c.effectiveFrom >= acc.effectiveFrom) ? c : acc,
    null
  );
}

const FERTILITY_STAGES: ReadonlySet<CycleLifeStage> = new Set(['regular']);

export const POSTPARTUM_PERIODS_REQUIRED = 2;

export function contextGuidance(
  context: Pick<CycleContextDto, 'lifeStage' | 'contraception'> | null,
  options: { periodsSinceContext?: number } = {}
): ContextGuidance {
  const { lifeStage, contraception } = context ?? DEFAULT_CONTEXT;
  const traits = CONTRACEPTION_TRAITS[contraception];
  const periodsSince = options.periodsSinceContext ?? 0;

  let suppressedReason: SuppressionReason | null = null;
  if (lifeStage === 'pregnancy' || lifeStage === 'pregnancy_loss' || lifeStage === 'menopause') {
    suppressedReason = lifeStage;
  } else if (lifeStage === 'no_bleeding' || lifeStage === 'hysterectomy') {
    suppressedReason = 'no_bleeding';
  } else if (traits.ovulationSuppressed === 'usually') {
    suppressedReason = 'hormonal';
  } else if (lifeStage === 'postpartum' && periodsSince < POSTPARTUM_PERIODS_REQUIRED) {
    suppressedReason = 'postpartum';
  }

  let excludesCycles: ContextGuidance['excludesCycles'] = null;
  if (
    ['pregnancy', 'pregnancy_loss', 'menopause', 'hysterectomy', 'no_bleeding'].includes(lifeStage)
  ) {
    excludesCycles = 'life_context';
  } else if (traits.ovulationSuppressed === 'usually') {
    excludesCycles = 'hormonal_context';
  } else if (lifeStage === 'postpartum') {
    excludesCycles = 'postpartum_context';
  }

  return {
    suppressedReason,
    fertilityMeaningful:
      traits.ovulationSuppressed === 'no' &&
      traits.hormonal !== 'unknown' &&
      FERTILITY_STAGES.has(lifeStage),
    predictionsCaveated: traits.ovulationSuppressed === 'sometimes',
    variabilityIsExpected: lifeStage === 'perimenopause' || lifeStage === 'pcos',
    hidePeriodActions: [
      'no_bleeding',
      'hysterectomy',
      'menopause',
      'pregnancy',
      'pregnancy_loss',
    ].includes(lifeStage),
    excludesCycles,
  };
}

export function contraceptionFromLegacy(type: string | null | undefined): ContraceptionMethod {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (type) {
    case 'pill':
      return 'pill_unspecified';
    case 'iud':
      return 'iud_unspecified';
    case 'hormonal_iud':
    case 'copper_iud':
    case 'implant':
    case 'patch':
    case 'ring':
    case 'other':
      return type;
    case 'shot':
      return 'injection';
    default:
      return 'none';
  }
}

export function lifeStageFromLegacy(stage: string | null | undefined): CycleLifeStage {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (stage) {
    case 'pcos':
    case 'perimenopause':
    case 'postpartum':
    case 'post_pill':
      return stage;
    default:
      return 'regular';
  }
}
