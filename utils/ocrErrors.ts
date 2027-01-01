// ML Kit's wording while Google Play services is still fetching the recognizer.
export const isTextReaderStillDownloading = (message: string) => /optional module/i.test(message);

export class TextReaderDownloadingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TextReaderDownloadingError';
  }
}

export class TextReaderMissingError extends Error {
  constructor() {
    super('The text reader is not installed');
    this.name = 'TextReaderMissingError';
  }
}
