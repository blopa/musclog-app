import { useCallback } from 'react';

// Only an intentionally synthetic thumbnail is returned by preview gallery actions.
// The native picker, user photos, cropping service and filesystem are never accessed.
export const SAMPLE_MEAL_THUMBNAIL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABICAIAAACGBWc0AAABnElEQVR4nO3cMU5DMRAE0BwhSCnTIdFxilyB3CMHoeFcnIce+h826++Z3TGMNLX/+mmsKNL3PxxPT06QQ/sE4jGQgQxkIAMJx0DCQM+v53z+EdCQS7tUKdAkTQtTERCQppiJDhTv8OvzlkkjExdo0iUvtSQQluYh02JAJJqYaRmgAp0yIzxQDU3AJA1Ur8M2QgJ16VCNYEC9OjwjA5UAKeiQjPBAjTpbIwmgfH3ePi6/RbZEYKB9OlSjZqBkfR7qYI2AJUICTerwjAykCoQ9X5qnDAYUzNoChCqRgQxkoOWB8kbv15cgfxkoYxTr7JBaDOhnYxCdPNMyQDs2D2EykIEMZCADjfyKldEoAmWMUEyZB0n8mx8t0aTU0PoQnU4gdhSBdIxQ5wsApFkilA4eSMEIWB8MkFqJgDoUoF4jbH1gQCJGcB0DFQK1GzF0wECNRiQdPFCLEU+HArQ14jFtHwTfi9+0bwK6a4RiursyaRe+7dMKFBgNScWLUOf3jUMNIDhT2cy+9awHtE+qa0h/ecFABjKQgYRjIAPN5RuK60rRFmtMQAAAAABJRU5ErkJggg==';

type Options = {
  quality: number;
  process: (fileUri: string) => Promise<void>;
  gallerySelectionLimit?: number;
};

export function useGalleryCaptureFlow({ process }: Options) {
  const cropAndProcess = useCallback(async () => process(SAMPLE_MEAL_THUMBNAIL), [process]);
  return { cropAndProcess, pickFromGallery: cropAndProcess };
}
