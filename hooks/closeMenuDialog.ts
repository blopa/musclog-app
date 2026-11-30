import type { Dispatch, SetStateAction } from 'react';

export function closeMenuDialog<T extends string>(
  setDialog: Dispatch<SetStateAction<T | 'menu' | null>>
): void {
  setDialog((current) => (current === 'menu' ? null : current));
}
