export type Generation = {
  begin: () => number;
  current: () => number;
  invalidate: () => void;
  isCurrent: (token: number) => boolean;
};

export function createGeneration(): Generation {
  let current = 0;

  return {
    begin: () => {
      current += 1;

      return current;
    },
    current: () => current,
    invalidate: () => {
      current += 1;
    },
    isCurrent: (token) => token === current,
  };
}
