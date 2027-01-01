export const isTextReaderDownloadable = false;

export const textReader = {
  getSnapshot: (): boolean => true,
  subscribe:
    (_listener: () => void): (() => void) =>
    () =>
      undefined,
  refresh: async (): Promise<void> => {},
};
