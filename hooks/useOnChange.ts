import { useState } from 'react';

export function useOnChange<T>(value: T, onChange: (previous: T, next: T) => void): void {
  const [seen, setSeen] = useState(value);

  if (!Object.is(seen, value)) {
    setSeen(value);
    onChange(seen, value);
  }
}
