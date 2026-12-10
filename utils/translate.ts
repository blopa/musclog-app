export type Translate = {
  (key: string): string;
  (key: string, options: Record<string, unknown>): string;
};
