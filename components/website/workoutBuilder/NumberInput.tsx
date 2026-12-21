import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isInRange, isWholeInRange, parseToolNumber } from '@/components/website/tools/toolNumbers';

import { FIELD, FIELD_STYLE } from './styles';

type NumberInputProps = {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  minimum: number;
  maximum: number;
  optional?: boolean;
  decimal?: boolean;
};

export function NumberInput({
  label,
  value,
  onChange,
  minimum,
  maximum,
  optional = false,
  decimal = false,
}: NumberInputProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'websiteToolWorkoutBuilder.numberInput' });
  const [editing, setEditing] = useState<string | null>(null);

  const parse = (input: string) => {
    const parsed = parseToolNumber(input);
    const inRange = decimal ? isInRange : isWholeInRange;
    return inRange(parsed, minimum, maximum) ? parsed : null;
  };

  const trimmed = editing?.trim() ?? '';
  const typingTrailingSeparator =
    decimal && /^\d+[.,]$/.test(trimmed) && parse(trimmed.slice(0, -1)) !== null;
  const invalid =
    editing !== null &&
    (trimmed === '' ? !optional : !typingTrailingSeparator && parse(trimmed) === null);
  const shown = value === undefined ? '' : String(value);

  return (
    <input
      aria-label={label}
      aria-invalid={invalid || undefined}
      title={invalid ? t('between', { minimum, maximum }) : undefined}
      className={FIELD}
      style={FIELD_STYLE}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={editing ?? shown}
      placeholder={optional ? '—' : undefined}
      onFocus={() => setEditing(shown)}
      onChange={(event) => {
        const input = event.currentTarget.value;
        setEditing(input);
        const nextTrimmed = input.trim();
        if (!nextTrimmed) {
          if (optional) {
            onChange(undefined);
          }

          return;
        }

        const parsed = parse(nextTrimmed);
        if (parsed !== null) {
          onChange(parsed);
        }
      }}
      onBlur={() => setEditing(null)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.currentTarget.blur();
        }
      }}
    />
  );
}
