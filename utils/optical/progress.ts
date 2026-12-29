/**
 * Optical transfer — receiver progress and ETA.
 *
 * Ported verbatim from decimen-optical-transfer (MIT), `shared/progress.ts`.
 *
 * THE RULE THIS FILE ENCODES: progress tracks FRAMES COLLECTED, never blocks solved. The LT
 * peeling cascade back-loads — blocks-solved sits near zero and then hockey-sticks to done,
 * while frame arrival is linear. A bar driven by solved blocks looks stalled for most of the
 * transfer and then teleports, which reads as a bug. Blocks belong on a secondary line only.
 *
 * `formatDuration` is for diagnostics. User-facing durations go through the app's Intl helpers
 * (`platework/src/utils/formatAppNumber` / `hooks/useFormatAppNumber.ts`) per AGENTS.md.
 */

export function expectedFountainOverhead(sourceBlocks: number): number {
  const k = Math.max(1, sourceBlocks);
  return Math.min(1.6, Math.max(1.15, 1.1 + 2.45 / Math.sqrt(k)));
}

export interface TransferProgressEstimate {
  fraction: number;
  expectedFrames: number;
  etaSeconds?: number;
  phase: 'collecting' | 'decoding';
}

export function averagePayloadBytesPerSecond(
  payloadBytes: number,
  fraction: number,
  elapsedSeconds: number
): number {
  return elapsedSeconds > 0 ? (payloadBytes * fraction) / elapsedSeconds : 0;
}

export function estimateTransferProgress(
  sourceBlocks: number,
  uniqueFrames: number,
  elapsedSeconds: number,
  solvedBlocks = 0
): TransferProgressEstimate {
  const minimumFrames = Math.max(1, sourceBlocks);
  const expectedFrames = Math.max(
    minimumFrames + 1,
    Math.ceil(minimumFrames * expectedFountainOverhead(minimumFrames))
  );
  const expectedRedundancy = expectedFrames - minimumFrames;

  let frameFraction: number;
  if (uniqueFrames < minimumFrames) {
    frameFraction = 0.86 * (uniqueFrames / minimumFrames);
  } else if (uniqueFrames <= expectedFrames) {
    frameFraction = 0.86 + 0.1 * ((uniqueFrames - minimumFrames) / expectedRedundancy);
  } else {
    const extra = (uniqueFrames - expectedFrames) / expectedRedundancy;
    frameFraction = 0.96 + 0.03 * (1 - Math.exp(-extra));
  }

  const decodedFraction = 0.99 * Math.min(1, solvedBlocks / minimumFrames);
  const fraction = Math.min(0.99, Math.max(frameFraction, decodedFraction));
  const phase = uniqueFrames < minimumFrames ? 'collecting' : 'decoding';
  const rate = elapsedSeconds > 0 ? uniqueFrames / elapsedSeconds : 0;

  const overshoot = uniqueFrames - expectedFrames;
  const target =
    overshoot < 0
      ? expectedFrames
      : expectedFrames + expectedRedundancy * (Math.floor(overshoot / expectedRedundancy) + 1);
  const etaSeconds =
    uniqueFrames >= 3 && elapsedSeconds >= 1 && rate > 0
      ? (target - uniqueFrames) / rate
      : undefined;

  return { fraction, expectedFrames, etaSeconds, phase };
}
