import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FIELD, FIELD_STYLE } from './styles';

const NUMBER_PATTERN = /^(?:[0-9]+(?:[.,][0-9]*)?|[.,][0-9]+)$/;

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
    const parsed = Number(input.replace(',', '.'));

    return NUMBER_PATTERN.test(input) &&
      parsed >= minimum &&
      parsed <= maximum &&
      (decimal || Number.isInteger(parsed))
      ? parsed
      : null;
  };

  const invalid = editing !== null && (editing.trim() === '' ? !optional : parse(editing) === null);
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
        if (!input.trim()) {
          if (optional) {
            onChange(undefined);
          }

          return;
        }

        const parsed = parse(input);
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
