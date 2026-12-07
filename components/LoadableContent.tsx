import type { ReactNode } from 'react';

type LoadableContentProps<T> = {
  isLoading: boolean;
  loading: ReactNode;
  content: T | null;
  empty: ReactNode;
  children: (content: T) => ReactNode;
};

export function LoadableContent<T>({
  isLoading,
  loading,
  content,
  empty,
  children,
}: LoadableContentProps<T>): ReactNode {
  if (isLoading) {
    return loading;
  }

  return content === null ? empty : children(content);
}
