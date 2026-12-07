import { useCallback } from 'react';

import { useSubModalState } from '@/hooks/useSubModalVisibility';

type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

export function useFieldErrors<Field extends string>(visible: boolean) {
  const [errors, setErrors] = useSubModalState<FieldErrors<Field>>(visible, {});

  const validate = useCallback(
    (checks: Partial<Record<Field, string | false>>) => {
      const failures = Object.entries(checks).filter(([, message]) => Boolean(message));
      setErrors(Object.fromEntries(failures) as FieldErrors<Field>);

      return failures.length === 0;
    },
    [setErrors]
  );

  const clearError = useCallback(
    (field: Field) =>
      setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current)),
    [setErrors]
  );

  return { errors, validate, clearError };
}
