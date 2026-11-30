export type SetEffortRecord = { repsInReserve: number; rirRecorded?: boolean };

export const RPE_AT_FAILURE = 10;

export function repsInReserveFromRpe(rpe: number | null): number | null {
  return rpe === null ? null : Math.min(9, Math.max(0, RPE_AT_FAILURE - rpe));
}

export function writeSetEffort(
  record: SetEffortRecord,
  repsInReserve: number | null | undefined
): void {
  const rated = repsInReserve != null && Number.isFinite(repsInReserve);
  record.repsInReserve = rated ? repsInReserve : 0;
  record.rirRecorded = rated;
}
