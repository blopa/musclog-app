export const isTextReaderDownloadable = false;

export const isTextReaderRequired = false;

export const textReader = {
  getSnapshot: (): boolean => true,
  hasDownloadedReader: (): boolean => false,
  subscribe:
    (_listener: () => void): (() => void) =>
    () =>
      undefined,
  refresh: async (): Promise<void> => {},
};
