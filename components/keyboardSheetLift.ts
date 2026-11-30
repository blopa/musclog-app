export type KeyboardSheetLiftInput = {
  keyboardTop: number;
  sheetTop: number;
  sheetHeight: number;
  focusedInputBottom: null | number;
  minSheetTop: number;
  inputGap: number;
};

export function computeKeyboardSheetLift({
  keyboardTop,
  sheetTop,
  sheetHeight,
  focusedInputBottom,
  minSheetTop,
  inputGap,
}: KeyboardSheetLiftInput): number {
  const liftToClearSheet = sheetTop + sheetHeight - keyboardTop;
  const maxLift = Math.max(0, sheetTop - minSheetTop);
  const liftToClearInput =
    focusedInputBottom === null
      ? 0
      : Math.min(focusedInputBottom + inputGap - keyboardTop, liftToClearSheet);

  return Math.max(0, liftToClearInput, Math.min(liftToClearSheet, maxLift));
}
