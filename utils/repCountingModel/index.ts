import { type MechanicType, normalizeMechanicType } from '@/utils/mechanicType';

import { MODEL_LOADERS, type SegmentClassifier } from './models';

const loadedClassifiers = new Map<MechanicType, SegmentClassifier>();

function classifierFor(mechanicType: MechanicType): SegmentClassifier {
  const loaded = loadedClassifiers.get(mechanicType);
  if (loaded) {
    return loaded;
  }

  const classifier = (MODEL_LOADERS[mechanicType] ?? MODEL_LOADERS.general)();
  loadedClassifiers.set(mechanicType, classifier);

  return classifier;
}

export function classifySegment(input: number[], mechanicType?: string): [number, number] {
  return classifierFor(normalizeMechanicType(mechanicType))(input);
}
